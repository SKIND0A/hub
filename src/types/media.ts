export type MediaCategory = 'MOVIE' | 'SERIES' | 'ANIME' | 'CARTOON' | 'GAME' | 'BOOK';

export type IconType =
  | 'green_check_box'
  | 'blue_check_box'
  | 'green_check'
  | 'green_star'
  | 'crown'
  | 'flame'
  | 'bolt'
  | 'heart'
  | 'diamond'
  | 'shield'
  | 'moon'
  | 'sun'
  | 'gamepad'
  | 'film'
  | 'music'
  | 'rocket';

export type PosterTheme =
  | 'space'
  | 'amber'
  | 'matrix'
  | 'crimson'
  | 'violet'
  | 'ocean'
  | 'noir'
  | 'emerald';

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

export interface SagaUserAggregate {
  userId: string;
  averageScore: number | null;
  ratedCount: number;
  totalParts: number;
  hasEleven: boolean;
}

export interface MediaItemWithDetails {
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
  genreList: string[];
  createdAt: string;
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

export interface CategoryViewResponse {
  users: PublicUser[];
  items: MediaItemWithDetails[];
  stats: CategoryStats;
  categoryCounts: Record<MediaCategory, number>;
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
    ratedCount?: number;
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

export interface HubOverviewResponse {
  users: PublicUser[];
  categories: HubCategoryCard[];
  unwatchedPool: MediaItemWithDetails[];
  userStats: HubUserStats[];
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

export interface CategoryMeta {
  id: MediaCategory;
  slug: string;
  label: string;
  addButtonLabel: string;
  singular: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'MOVIE', slug: 'movies', label: 'Фильмы', addButtonLabel: 'Добавить фильм', singular: 'фильм' },
  { id: 'SERIES', slug: 'series', label: 'Сериалы', addButtonLabel: 'Добавить сериал', singular: 'сериал' },
  { id: 'ANIME', slug: 'anime', label: 'Аниме', addButtonLabel: 'Добавить аниме', singular: 'аниме' },
  { id: 'CARTOON', slug: 'cartoons', label: 'Мульты', addButtonLabel: 'Добавить мульт', singular: 'мульт' },
  { id: 'GAME', slug: 'games', label: 'Игры', addButtonLabel: 'Добавить игру', singular: 'игру' },
  { id: 'BOOK', slug: 'books', label: 'Книги', addButtonLabel: 'Добавить книгу', singular: 'книгу' },
];

export const HIDDEN_CATEGORIES: ReadonlySet<MediaCategory> = new Set(['GAME', 'BOOK']);

export const VISIBLE_CATEGORIES: CategoryMeta[] = CATEGORY_LIST.filter(
  (c) => !HIDDEN_CATEGORIES.has(c.id),
);

export const POSTER_THEME_OPTIONS: Array<{ value: PosterTheme; label: string }> = [
  { value: 'space', label: 'Космос и звёзды (янтарно-синий)' },
  { value: 'amber', label: 'Дюна и золото (тёплый янтарь)' },
  { value: 'matrix', label: 'Киберпанк и код (изумрудный)' },
  { value: 'crimson', label: 'Драма и экшен (рубиновый)' },
  { value: 'violet', label: 'Фэнтези и магия (аметист)' },
  { value: 'ocean', label: 'Триллер и нуар (глубокий океан)' },
  { value: 'noir', label: 'Монохром и графит (классика)' },
  { value: 'emerald', label: 'Приключения (лесной нефрит)' },
];
