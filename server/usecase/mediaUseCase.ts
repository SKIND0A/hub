import crypto from 'crypto';
import {
  MEDIA_CATEGORIES,
  computeItemDetails,
  roundOneDecimal,
  sanitizeExternalUrl,
  toPublicUser,
  type CategoryStats,
  type HubCategoryCard,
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
  } {
    const users = this.userRepo.findAll().map(toPublicUser);
    const categories: HubCategoryCard[] = [];
    const unwatchedPool: MediaItemWithDetails[] = [];

    for (const category of MEDIA_CATEGORIES) {
      const { items, stats } = this.buildCategoryTree(category, users);
      const leafItems = items.flatMap((i) => (i.isGroup ? i.parts : [i]));

      const recentRated = [...leafItems]
        .filter((i) => i.averageScore !== null)
        .sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0))
        .slice(0, 4)
        .map((i) => ({
          id: i.id,
          title: i.title,
          releaseYear: i.releaseYear,
          posterUrl: i.posterUrl,
          posterTheme: i.posterTheme,
          averageScore: i.averageScore,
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
        const { items } = this.buildCategoryTree(category, users);
        const leafItems = items.flatMap((i) => (i.isGroup ? i.parts : [i]));
        unwatchedPool.push(...leafItems.filter((i) => i.isUnwatchedByAll));
      }
    }

    return { users, categories, unwatchedPool };
  }

  createMedia(
    cmd: CreateMediaCommand,
    actorUserId: string,
  ): { createdId: string; isSaga: boolean } {
    const title = cmd.title.trim();
    if (!title) {
      throw new AppError('Введите название тайтла', 400);
    }

    const cleanExternalUrl = sanitizeExternalUrl(cmd.externalUrl);
    const cleanPosterUrl = sanitizeExternalUrl(cmd.posterUrl);
    const cleanGenres = cmd.genres
      .split(',')
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean)
      .join(', ');
    const posterTheme: PosterTheme = cmd.posterTheme ?? 'space';

    // Saga creation path
    if (cmd.addAsSaga && cmd.sagaParts && cmd.sagaParts.length > 1) {
      const sagaId = `saga_${crypto.randomBytes(6).toString('hex')}`;
      const sagaTitle = (cmd.sagaName || title).trim();
      const firstPart = cmd.sagaParts[0];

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
        releaseYear: firstPart.releaseYear ?? cmd.releaseYear ?? null,
        genres: cleanGenres || (firstPart.genres ?? []).join(', '),
      });

      const sortedParts = [...cmd.sagaParts].sort((a, b) => a.partOrder - b.partOrder);
      let matchedPartId: string | null = null;

      for (const part of sortedParts) {
        const partId = `med_${crypto.randomBytes(6).toString('hex')}`;
        const partGenres =
          part.genres && part.genres.length > 0 ? part.genres.join(', ') : cleanGenres;

        this.mediaRepo.create({
          id: partId,
          category: cmd.category,
          title: part.title.trim(),
          originalTitle: part.originalTitle?.trim() || null,
          isGroup: false,
          parentId: sagaId,
          partOrder: part.partOrder,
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
    if (cmd.externalId && cmd.externalId.trim()) {
      const existing = this.mediaRepo.findByExternalId(
        cmd.externalId.trim(),
        cmd.category,
      );
      if (existing) {
        throw new AppError(
          `«${existing.title}» уже есть в этой категории`,
          409,
        );
      }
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
      externalId: cmd.externalId?.trim() || null,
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
