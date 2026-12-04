export const MEDIA_CATEGORIES = ['MOVIE', 'SERIES', 'ANIME', 'CARTOON', 'GAME', 'BOOK'] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const ICON_TYPES = [
  'green_check_box',
  'blue_check_box',
  'green_check',
  'green_star',
  'crown',
  'flame',
  'bolt',
  'heart',
  'diamond',
  'shield',
  'moon',
  'sun',
  'gamepad',
  'film',
  'music',
  'rocket',
] as const;
export type IconType = (typeof ICON_TYPES)[number];

export const POSTER_THEMES = [
  'space',
  'amber',
  'matrix',
  'crimson',
  'violet',
  'ocean',
  'noir',
  'emerald',
] as const;
export type PosterTheme = (typeof POSTER_THEMES)[number];

export interface User {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  iconType: IconType;
  accentColor: string;
  nameColor: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  iconType: IconType;
  accentColor: string;
  nameColor: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface UserStatus {
  id: string;
  userId: string;
  mediaItemId: string;
  score: number | null;
  watched: boolean;
  comment: string | null;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  category: MediaCategory;
  title: string;
  originalTitle: string | null;
  isGroup: boolean;
  parentId: string | null;
  partOrder: number | null;
  externalId: string | null;
  externalUrl: string | null;
  posterUrl: string | null;
  posterTheme: PosterTheme;
  releaseYear: number | null;
  genres: string;
  createdAt: string;
}

export interface SagaUserAggregate {
  userId: string;
  averageScore: number | null;
  ratedCount: number;
  totalParts: number;
  hasEleven: boolean;
}

export interface MediaItemWithDetails extends MediaItem {
  genreList: string[];
  statuses: Record<string, { score: number | null; watched: boolean; comment: string | null }>;
  averageScore: number | null;
  ratedCount: number;
  hasEleven: boolean;
  isUnwatchedByAll: boolean;
  parts: MediaItemWithDetails[];
  sagaUserAggregates?: Record<string, SagaUserAggregate>;
}

export interface CategoryStats {
  category: MediaCategory;
  topLevelCount: number;
  totalEntitiesCount: number;
  sagaCount: number;
  clubAverage: number | null;
  masterpieceCount: number;
  unwatchedCount: number;
}

export interface HubCategoryCard {
  category: MediaCategory;
  count: number;
  sagaCount: number;
  unwatchedCount: number;
  recentRated: Array<{
    id: string;
    title: string;
    releaseYear: number | null;
    posterUrl: string | null;
    posterTheme: PosterTheme;
    averageScore: number | null;
    ratedCount: number;
    hasEleven: boolean;
  }>;
}

export interface HubUserStats {
  userId: string;
  moviesWatched: number;
  seriesWatched: number;
  animeWatched: number;
  cartoonsWatched: number;
  totalWatched: number;
  masterpiecesCount: number;
  lowScoresCount: number;
  commentsCount: number;
  uniqueGenresCount: number;
  sagasCompleted: number;
  averageScore: number | null;
}

export interface MetadataPartSuggestion {
  externalId: string;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  posterUrl: string | null;
  externalUrl: string;
  genres: string[];
  partOrder: number;
}

export interface MetadataLookupResult {
  externalId: string;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  genres: string[];
  posterUrl: string | null;
  posterTheme: PosterTheme;
  externalUrl: string;
  kpRating: number | null;
  category: MediaCategory;
  matchProbability: number;
  source: 'wikidata_parser' | 'kinopoisk_api' | 'builtin_catalog' | 'url_parser';
  sagaName: string | null;
  sagaParts: MetadataPartSuggestion[];
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    iconType: user.iconType,
    accentColor: user.accentColor,
    nameColor: user.nameColor,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

export function parseGenres(genresRaw: string): string[] {
  return genresRaw
    .split(',')
    .map((g) => g.trim().toLowerCase())
    .filter(Boolean);
}

export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Support shorthand like kinopoisk.ru/film/258687
  const normalized =
    /^kinopoisk\.ru\//i.test(trimmed) || /^www\.kinopoisk\.ru\//i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeItemDetails(
  item: MediaItem,
  allStatuses: UserStatus[],
  users: PublicUser[],
  childItems: MediaItem[] = [],
): MediaItemWithDetails {
  const statusMap: Record<
    string,
    { score: number | null; watched: boolean; comment: string | null }
  > = {};
  const itemStatuses = allStatuses.filter((s) => s.mediaItemId === item.id);

  for (const user of users) {
    const match = itemStatuses.find((s) => s.userId === user.id);
    statusMap[user.id] = {
      score: match?.score ?? null,
      watched: Boolean(match?.watched || (match?.score !== null && match?.score !== undefined)),
      comment: match?.comment ?? null,
    };
  }

  if (item.isGroup) {
    const sortedChildren = [...childItems].sort(
      (a, b) => (a.partOrder ?? 999) - (b.partOrder ?? 999),
    );
    const parts = sortedChildren.map((child) =>
      computeItemDetails(child, allStatuses, users, []),
    );

    const sagaUserAggregates: Record<string, SagaUserAggregate> = {};
    const allPartScores: number[] = [];
    let anyEleven = false;

    for (const user of users) {
      const userScores = parts
        .map((p) => p.statuses[user.id]?.score)
        .filter((s): s is number => typeof s === 'number');

      const hasUserEleven = userScores.some((s) => s === 11);
      if (hasUserEleven) anyEleven = true;

      const avg =
        userScores.length > 0
          ? roundOneDecimal(userScores.reduce((acc, v) => acc + v, 0) / userScores.length)
          : null;

      sagaUserAggregates[user.id] = {
        userId: user.id,
        averageScore: avg,
        ratedCount: userScores.length,
        totalParts: parts.length,
        hasEleven: hasUserEleven,
      };
      allPartScores.push(...userScores);
    }

    const overallAverage =
      allPartScores.length > 0
        ? roundOneDecimal(allPartScores.reduce((acc, v) => acc + v, 0) / allPartScores.length)
        : null;

    return {
      ...item,
      genreList: parseGenres(item.genres),
      statuses: statusMap,
      averageScore: overallAverage,
      ratedCount: allPartScores.length,
      hasEleven: anyEleven,
      isUnwatchedByAll: allPartScores.length === 0,
      parts,
      sagaUserAggregates,
    };
  }

  const numericScores = Object.values(statusMap)
    .map((s) => s.score)
    .filter((s): s is number => typeof s === 'number');

  const averageScore =
    numericScores.length > 0
      ? roundOneDecimal(numericScores.reduce((acc, v) => acc + v, 0) / numericScores.length)
      : null;

  return {
    ...item,
    genreList: parseGenres(item.genres),
    statuses: statusMap,
    averageScore,
    ratedCount: numericScores.length,
    hasEleven: numericScores.some((s) => s === 11),
    isUnwatchedByAll: numericScores.length === 0,
    parts: [],
  };
}
