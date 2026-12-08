import crypto from 'crypto';
import {
  MEDIA_CATEGORIES,
  computeItemDetails,
  roundOneDecimal,
  sanitizeExternalUrl,
  toPublicUser,
  type CategoryStats,
  type HubCategoryCard,
  type HubUserStats,
  type MediaCategory,
  type MediaItemWithDetails,
  type MetadataLookupResult,
  type PosterTheme,
  type PublicUser,
} from '../domain/entities.js';
import type {
  MediaRepository,
  MetadataProvider,
  SequelsLookupInput,
  SequelsLookupResult,
  UserRepository,
} from '../domain/ports.js';
import { AppError } from './authUseCase.js';

const MAX_SAGA_PARTS = 30;
const MAX_ITEMS_PER_CATEGORY = 5000;
const MAX_TITLE_LEN = 200;
const MIN_RELEASE_YEAR = 1880;
const MAX_RELEASE_YEAR = 2100;

function normalizeMediaTitle(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/ё/g, 'е');
}

function isSameTitleAndYear(
  titleA: string,
  yearA: number | null | undefined,
  titleB: string,
  yearB: number | null | undefined,
): boolean {
  if (normalizeMediaTitle(titleA) !== normalizeMediaTitle(titleB)) {
    return false;
  }
  if (typeof yearA === 'number' && typeof yearB === 'number') {
    return yearA === yearB;
  }
  return true;
}

export interface CreateMediaCommand {
  category: MediaCategory;
  title: string;
  originalTitle?: string | null;
  releaseYear?: number | null;
  genres: string;
  externalId?: string | null;
  externalUrl?: string | null;
  posterUrl?: string | null;
  posterTheme?: PosterTheme;
  initialScore?: number | null;
  initialComment?: string | null;
  addAsSaga?: boolean;
  sagaName?: string | null;
  sagaParts?: Array<{
    externalId?: string | null;
    title: string;
    originalTitle?: string | null;
    releaseYear?: number | null;
    posterUrl?: string | null;
    externalUrl?: string | null;
    genres?: string[];
    partOrder: number;
  }>;
}

export class MediaUseCase {
  private readonly mediaRepo: MediaRepository;
  private readonly userRepo: UserRepository;
  private readonly metadataProvider: MetadataProvider;

  constructor(
    mediaRepo: MediaRepository,
    userRepo: UserRepository,
    metadataProvider: MetadataProvider,
  ) {
    this.mediaRepo = mediaRepo;
    this.userRepo = userRepo;
    this.metadataProvider = metadataProvider;
  }

  private buildCategoryTree(
    category: MediaCategory,
    users: PublicUser[],
  ): { items: MediaItemWithDetails[]; stats: CategoryStats } {
    const rawItems = this.mediaRepo.findByCategory(category);
    const allStatuses = this.mediaRepo.findAllStatuses();

    const childrenByParent = new Map<string, typeof rawItems>();
    const topLevelRaw: typeof rawItems = [];

    for (const item of rawItems) {
      if (item.parentId) {
        const list = childrenByParent.get(item.parentId) ?? [];
        list.push(item);
        childrenByParent.set(item.parentId, list);
      } else {
        topLevelRaw.push(item);
      }
    }

    const items = topLevelRaw.map((item) =>
      computeItemDetails(item, allStatuses, users, childrenByParent.get(item.id) ?? []),
    );

    // Compute stats for category
    const scorableUnits: MediaItemWithDetails[] = [];
    let sagaCount = 0;

    for (const item of items) {
      if (item.isGroup) {
        sagaCount++;
        scorableUnits.push(...item.parts);
      } else {
        scorableUnits.push(item);
      }
    }

    const ratedUnits = scorableUnits.filter((u) => u.averageScore !== null);
    const clubAverage =
      ratedUnits.length > 0
        ? roundOneDecimal(
            ratedUnits.reduce((acc, u) => acc + (u.averageScore ?? 0), 0) /
              ratedUnits.length,
          )
        : null;

    const masterpieceCount = scorableUnits.filter((u) => u.hasEleven).length;
    const unwatchedCount = scorableUnits.filter((u) => u.isUnwatchedByAll).length;

    return {
      items,
      stats: {
        category,
        topLevelCount: items.length,
        totalEntitiesCount: scorableUnits.length,
        sagaCount,
        clubAverage,
        masterpieceCount,
        unwatchedCount,
      },
    };
  }

  getCategoryView(category: MediaCategory): {
    users: PublicUser[];
    items: MediaItemWithDetails[];
    stats: CategoryStats;
    categoryCounts: Record<MediaCategory, number>;
  } {
    const users = this.userRepo.findAll().map(toPublicUser);
    const { items, stats } = this.buildCategoryTree(category, users);

    const allItems = this.mediaRepo.findAll();
    const categoryCounts = MEDIA_CATEGORIES.reduce(
      (acc, cat) => {
        acc[cat] = allItems.filter((i) => i.category === cat && !i.parentId).length;
        return acc;
      },
      {} as Record<MediaCategory, number>,
    );

    return { users, items, stats, categoryCounts };
  }

  getHubOverview(): {
    users: PublicUser[];
    categories: HubCategoryCard[];
    unwatchedPool: MediaItemWithDetails[];
    userStats: HubUserStats[];
  } {
    const users = this.userRepo.findAll().map(toPublicUser);
    const categories: HubCategoryCard[] = [];
    const unwatchedPool: MediaItemWithDetails[] = [];

    const statsAcc = new Map<
      string,
      {
        moviesWatched: number;
        seriesWatched: number;
        animeWatched: number;
        cartoonsWatched: number;
        totalWatched: number;
        masterpiecesCount: number;
        lowScoresCount: number;
        commentsCount: number;
        genres: Set<string>;
        sagasCompleted: number;
        scoreSum: number;
        scoreCount: number;
      }
    >();

    for (const user of users) {
      statsAcc.set(user.id, {
        moviesWatched: 0,
        seriesWatched: 0,
        animeWatched: 0,
        cartoonsWatched: 0,
        totalWatched: 0,
        masterpiecesCount: 0,
        lowScoresCount: 0,
        commentsCount: 0,
        genres: new Set<string>(),
        sagasCompleted: 0,
        scoreSum: 0,
        scoreCount: 0,
      });
    }

    const leavesByCategory = new Map<MediaCategory, MediaItemWithDetails[]>();

    for (const category of MEDIA_CATEGORIES) {
      const { items, stats } = this.buildCategoryTree(category, users);
      const leafItems = items.flatMap((i) => (i.isGroup ? i.parts : [i]));
      leavesByCategory.set(category, leafItems);

      // Count completed sagas per user
      for (const item of items) {
        if (!item.isGroup || item.parts.length === 0) continue;
        for (const user of users) {
          const agg = item.sagaUserAggregates?.[user.id];
          if (agg && agg.ratedCount >= item.parts.length) {
            statsAcc.get(user.id)!.sagasCompleted++;
          }
        }
      }

      // Accumulate per-user watch & rating stats
      for (const leaf of leafItems) {
        for (const user of users) {
          const st = leaf.statuses[user.id];
          if (!st) continue;
          const acc = statsAcc.get(user.id)!;
          if (st.comment && st.comment.trim().length > 0) {
            acc.commentsCount++;
          }
          const isWatched = st.watched || st.score !== null;
          if (!isWatched) continue;

          if (category === 'MOVIE') acc.moviesWatched++;
          else if (category === 'SERIES') acc.seriesWatched++;
          else if (category === 'ANIME') acc.animeWatched++;
          else if (category === 'CARTOON') acc.cartoonsWatched++;

          if (
            category === 'MOVIE' ||
            category === 'SERIES' ||
            category === 'ANIME' ||
            category === 'CARTOON'
          ) {
            acc.totalWatched++;
          }

          for (const g of leaf.genreList) {
            if (g) acc.genres.add(g);
          }

          if (typeof st.score === 'number') {
            acc.scoreSum += st.score;
            acc.scoreCount++;
            if (st.score === 11) acc.masterpiecesCount++;
            if (st.score <= 4) acc.lowScoresCount++;
          }
        }
      }

      const recentRated = [...leafItems]
        .filter((i) => i.averageScore !== null)
        .sort((a, b) => {
          const scoreDiff = (b.averageScore ?? 0) - (a.averageScore ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
          const countDiff = b.ratedCount - a.ratedCount;
          if (countDiff !== 0) return countDiff;
          return Number(b.hasEleven) - Number(a.hasEleven);
        })
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          title: i.title,
          releaseYear: i.releaseYear,
          posterUrl: i.posterUrl,
          posterTheme: i.posterTheme,
          averageScore: i.averageScore,
          ratedCount: i.ratedCount,
          hasEleven: i.hasEleven,
        }));

      categories.push({
        category,
        count: stats.topLevelCount,
        sagaCount: stats.sagaCount,
        unwatchedCount: stats.unwatchedCount,
        recentRated,
      });

      if (category === 'MOVIE') {
        unwatchedPool.push(...leafItems.filter((i) => i.isUnwatchedByAll));
      }
    }

    // If all movies are rated, include unwatched items from other categories for roulette
    if (unwatchedPool.length === 0) {
      for (const category of MEDIA_CATEGORIES) {
        if (category === 'MOVIE') continue;
        const leafItems = leavesByCategory.get(category) ?? [];
        unwatchedPool.push(...leafItems.filter((i) => i.isUnwatchedByAll));
      }
    }

    const userStats: HubUserStats[] = users.map((u) => {
      const acc = statsAcc.get(u.id)!;
      return {
        userId: u.id,
        moviesWatched: acc.moviesWatched,
        seriesWatched: acc.seriesWatched,
        animeWatched: acc.animeWatched,
        cartoonsWatched: acc.cartoonsWatched,
        totalWatched: acc.totalWatched,
        masterpiecesCount: acc.masterpiecesCount,
        lowScoresCount: acc.lowScoresCount,
        commentsCount: acc.commentsCount,
        uniqueGenresCount: acc.genres.size,
        sagasCompleted: acc.sagasCompleted,
        averageScore:
          acc.scoreCount > 0 ? roundOneDecimal(acc.scoreSum / acc.scoreCount) : null,
      };
    });

    return { users, categories, unwatchedPool, userStats };
  }

  createMedia(
    cmd: CreateMediaCommand,
    actorUserId: string,
  ): { createdId: string; isSaga: boolean } {
    const title = cmd.title.trim().replace(/\s+/g, ' ');
    if (!title || title.length > MAX_TITLE_LEN) {
      throw new AppError('Введите корректное название тайтла (от 1 до 200 символов)', 400);
    }
    if (
      cmd.releaseYear !== null &&
      cmd.releaseYear !== undefined &&
      (!Number.isInteger(cmd.releaseYear) ||
        cmd.releaseYear < MIN_RELEASE_YEAR ||
        cmd.releaseYear > MAX_RELEASE_YEAR)
    ) {
      throw new AppError('Год выхода должен быть от 1880 до 2100', 400);
    }

    const existingInCategory = this.mediaRepo.findByCategory(cmd.category);
    if (existingInCategory.length >= MAX_ITEMS_PER_CATEGORY) {
      throw new AppError('Достигнут лимит записей в этой категории', 400);
    }

    const cleanExternalUrl = sanitizeExternalUrl(cmd.externalUrl);
    const cleanPosterUrl = sanitizeExternalUrl(cmd.posterUrl);
    const cleanGenres = cmd.genres
      .split(',')
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12)
      .join(', ');
    const posterTheme: PosterTheme = cmd.posterTheme ?? 'space';

    // Saga creation path
    if (cmd.addAsSaga) {
      const rawParts = cmd.sagaParts ?? [];
      if (rawParts.length < 2) {
        throw new AppError('В саге должно быть минимум 2 части', 400);
      }
      if (rawParts.length > MAX_SAGA_PARTS) {
        throw new AppError(`В одной саге может быть не более ${MAX_SAGA_PARTS} частей`, 400);
      }
      if (existingInCategory.length + rawParts.length + 1 > MAX_ITEMS_PER_CATEGORY) {
        throw new AppError('Достигнут лимит записей в этой категории', 400);
      }

      const sagaTitle = (cmd.sagaName || title).trim().replace(/\s+/g, ' ');
      if (!sagaTitle || sagaTitle.length > MAX_TITLE_LEN) {
        throw new AppError('Введите корректное название саги (от 1 до 200 символов)', 400);
      }

      const normSagaTitle = normalizeMediaTitle(sagaTitle);
      const duplicateSaga = existingInCategory.find(
        (item) => item.isGroup && normalizeMediaTitle(item.title) === normSagaTitle,
      );
      if (duplicateSaga) {
        throw new AppError(`Сага «${duplicateSaga.title}» уже есть в этой категории`, 409);
      }

      const sortedParts = [...rawParts].sort((a, b) => a.partOrder - b.partOrder);
      const seenPartExtIds = new Set<string>();
      const seenParts: Array<{ title: string; year: number | null }> = [];

      for (const part of sortedParts) {
        const cleanPartTitle = part.title.trim().replace(/\s+/g, ' ');
        if (!cleanPartTitle || cleanPartTitle.length > MAX_TITLE_LEN) {
          throw new AppError('У каждой части саги должно быть корректное название (1–200 символов)', 400);
        }
        const partYear = part.releaseYear ?? null;
        if (
          partYear !== null &&
          (!Number.isInteger(partYear) ||
            partYear < MIN_RELEASE_YEAR ||
            partYear > MAX_RELEASE_YEAR)
        ) {
          throw new AppError(`Некорректный год выхода у части «${cleanPartTitle}»`, 400);
        }

        const partExtId = part.externalId?.trim() || null;
        if (partExtId) {
          if (seenPartExtIds.has(partExtId)) {
            throw new AppError(`В саге обнаружены повторяющиеся части: «${cleanPartTitle}»`, 400);
          }
          seenPartExtIds.add(partExtId);

          const existingByExt = existingInCategory.find(
            (item) => item.externalId && item.externalId === partExtId,
          );
          if (existingByExt) {
            throw new AppError(`«${existingByExt.title}» уже есть в этой категории`, 409);
          }
        }

        const dupWithinSaga = seenParts.find((prev) =>
          isSameTitleAndYear(prev.title, prev.year, cleanPartTitle, partYear),
        );
        if (dupWithinSaga) {
          throw new AppError(`В саге обнаружены повторяющиеся части: «${cleanPartTitle}»`, 400);
        }
        seenParts.push({ title: cleanPartTitle, year: partYear });

        const dupInCatalog = existingInCategory.find(
          (item) =>
            !item.isGroup &&
            isSameTitleAndYear(item.title, item.releaseYear, cleanPartTitle, partYear),
        );
        if (dupInCatalog) {
          throw new AppError(`«${dupInCatalog.title}» уже есть в этой категории`, 409);
        }
      }

      const sagaId = `saga_${crypto.randomBytes(6).toString('hex')}`;
      const firstPart = sortedParts[0];
      const partYears = sortedParts
        .map((p) => p.releaseYear)
        .filter((y): y is number => typeof y === 'number' && y >= MIN_RELEASE_YEAR && y <= MAX_RELEASE_YEAR);
      const sagaReleaseYear =
        partYears.length > 0 ? Math.min(...partYears) : (cmd.releaseYear ?? null);

      this.mediaRepo.create({
        id: sagaId,
        category: cmd.category,
        title: sagaTitle,
        originalTitle: cmd.originalTitle?.trim() || firstPart.originalTitle || null,
        isGroup: true,
        parentId: null,
        partOrder: null,
        externalId: `saga-${sagaId}`,
        externalUrl: sanitizeExternalUrl(firstPart.externalUrl) || cleanExternalUrl,
        posterUrl: sanitizeExternalUrl(firstPart.posterUrl) || cleanPosterUrl,
        posterTheme,
        releaseYear: sagaReleaseYear,
        genres: cleanGenres || (firstPart.genres ?? []).join(', '),
      });

      let matchedPartId: string | null = null;

      for (let i = 0; i < sortedParts.length; i++) {
        const part = sortedParts[i];
        const partId = `med_${crypto.randomBytes(6).toString('hex')}`;
        const partGenres =
          part.genres && part.genres.length > 0 ? part.genres.slice(0, 8).join(', ') : cleanGenres;

        this.mediaRepo.create({
          id: partId,
          category: cmd.category,
          title: part.title.trim().replace(/\s+/g, ' '),
          originalTitle: part.originalTitle?.trim() || null,
          isGroup: false,
          parentId: sagaId,
          partOrder: i + 1,
          externalId: part.externalId?.trim() || null,
          externalUrl: sanitizeExternalUrl(part.externalUrl),
          posterUrl: sanitizeExternalUrl(part.posterUrl) || cleanPosterUrl,
          posterTheme,
          releaseYear: part.releaseYear ?? null,
          genres: partGenres,
        });

        if (
          cmd.externalId &&
          part.externalId &&
          cmd.externalId.trim() === part.externalId.trim()
        ) {
          matchedPartId = partId;
        }
      }

      const initialComment = cmd.initialComment?.trim() || null;
      const hasInitialScore =
        typeof cmd.initialScore === 'number' &&
        cmd.initialScore >= 1 &&
        cmd.initialScore <= 11;
      if ((hasInitialScore || initialComment) && matchedPartId) {
        this.mediaRepo.upsertStatus(
          actorUserId,
          matchedPartId,
          hasInitialScore ? cmd.initialScore! : null,
          initialComment,
        );
      }

      return { createdId: sagaId, isSaga: true };
    }

    // Duplicate check by externalId for single item
    const cleanExternalId = cmd.externalId?.trim() || null;
    if (cleanExternalId) {
      const existing = this.mediaRepo.findByExternalId(
        cleanExternalId,
        cmd.category,
      );
      if (existing) {
        throw new AppError(
          `«${existing.title}» уже есть в этой категории`,
          409,
        );
      }
    }

    // Duplicate check by normalized title + releaseYear in the same category
    const duplicateByTitle = existingInCategory.find(
      (item) =>
        !item.isGroup &&
        isSameTitleAndYear(item.title, item.releaseYear, title, cmd.releaseYear ?? null),
    );
    if (duplicateByTitle) {
      throw new AppError(
        `«${duplicateByTitle.title}» уже есть в этой категории`,
        409,
      );
    }

    const mediaId = `med_${crypto.randomBytes(6).toString('hex')}`;
    this.mediaRepo.create({
      id: mediaId,
      category: cmd.category,
      title,
      originalTitle: cmd.originalTitle?.trim() || null,
      isGroup: false,
      parentId: null,
      partOrder: null,
      externalId: cleanExternalId,
      externalUrl: cleanExternalUrl,
      posterUrl: cleanPosterUrl,
      posterTheme,
      releaseYear: cmd.releaseYear ?? null,
      genres: cleanGenres,
    });

    const initialComment = cmd.initialComment?.trim() || null;
    const hasInitialScore =
      typeof cmd.initialScore === 'number' &&
      cmd.initialScore >= 1 &&
      cmd.initialScore <= 11;
    if (hasInitialScore || initialComment) {
      this.mediaRepo.upsertStatus(
        actorUserId,
        mediaId,
        hasInitialScore ? cmd.initialScore! : null,
        initialComment,
      );
    }

    return { createdId: mediaId, isSaga: false };
  }

  setScore(
    mediaItemId: string,
    targetUserId: string,
    score: number | null,
    comment?: string | null,
  ): void {
    const item = this.mediaRepo.findById(mediaItemId);
    if (!item) {
      throw new AppError('Тайтл не найден', 404);
    }
    if (item.isGroup) {
      throw new AppError('Оценка выставляется отдельным частям саги', 400);
    }

    const targetUser = this.userRepo.findById(targetUserId);
    if (!targetUser) {
      throw new AppError('Участник не найден', 404);
    }

    if (score !== null && (!Number.isInteger(score) || score < 1 || score > 11)) {
      throw new AppError('Оценка должна быть целым числом от 1 до 11', 400);
    }

    const normalizedComment =
      comment === undefined ? undefined : comment?.trim().slice(0, 500) || null;
    this.mediaRepo.upsertStatus(targetUserId, mediaItemId, score, normalizedComment);
  }

  deleteMedia(mediaItemId: string): void {
    const deleted = this.mediaRepo.deleteById(mediaItemId);
    if (!deleted) {
      throw new AppError('Тайтл не найден', 404);
    }
  }

  async lookupMetadata(
    query: string,
    category: MediaCategory,
  ): Promise<{ results: MetadataLookupResult[]; apiConfigured: boolean }> {
    return this.metadataProvider.lookup(query, category);
  }

  async lookupSequels(input: SequelsLookupInput): Promise<SequelsLookupResult> {
    return this.metadataProvider.lookupSequels(input);
  }
}
