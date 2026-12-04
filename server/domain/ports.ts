import type {
  IconType,
  MediaCategory,
  MediaItem,
  MetadataLookupResult,
  MetadataPartSuggestion,
  PosterTheme,
  User,
  UserStatus,
} from './entities.js';

export interface CreateUserInput {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  iconType: IconType;
  accentColor: string;
  nameColor?: string | null;
}

export interface UpdateUserProfileInput {
  displayName?: string;
  iconType?: IconType;
  accentColor?: string;
  nameColor?: string | null;
  avatarUrl?: string | null;
  avatarData?: Buffer | null;
  avatarMime?: string | null;
}

export interface CreateMediaItemInput {
  id: string;
  category: MediaCategory;
  title: string;
  originalTitle?: string | null;
  isGroup?: boolean;
  parentId?: string | null;
  partOrder?: number | null;
  externalId?: string | null;
  externalUrl?: string | null;
  posterUrl?: string | null;
  posterTheme?: PosterTheme;
  releaseYear?: number | null;
  genres: string;
}

export interface UserRepository {
  findAll(): User[];
  findById(id: string): User | null;
  findByUsername(username: string): User | null;
  create(input: CreateUserInput): User;
  updateProfile(id: string, input: UpdateUserProfileInput): User | null;
  findAvatarById(id: string): { data: Buffer; mime: string } | null;
  updatePassword(id: string, passwordHash: string): boolean;
  deleteById(id: string): boolean;
}

export interface MediaRepository {
  findAll(): MediaItem[];
  findByCategory(category: MediaCategory): MediaItem[];
  findById(id: string): MediaItem | null;
  findByExternalId(externalId: string, category: MediaCategory): MediaItem | null;
  create(input: CreateMediaItemInput): MediaItem;
  deleteById(id: string): boolean;
  findAllStatuses(): UserStatus[];
  upsertStatus(
    userId: string,
    mediaItemId: string,
    score: number | null,
    comment?: string | null,
  ): UserStatus;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, hash: string): Promise<boolean>;
}

export interface AuthTokenPayload {
  userId: string;
  username: string;
}

export interface TokenService {
  sign(payload: AuthTokenPayload): Promise<string>;
  verify(token: string): Promise<AuthTokenPayload | null>;
}

export interface MetadataCache {
  get<T>(key: string): { value: T; source: string } | null;
  set<T>(key: string, value: T, source: string, ttlMs: number): void;
}

export interface SequelsLookupInput {
  externalId: string;
  title: string;
  originalTitle?: string | null;
  releaseYear?: number | null;
  posterUrl?: string | null;
  genres?: string[];
  isSeries?: boolean;
}

export interface SequelsLookupResult {
  sagaName: string | null;
  sagaParts: MetadataPartSuggestion[];
}

export interface MetadataProvider {
  lookup(query: string, category: MediaCategory): Promise<{
    results: MetadataLookupResult[];
    apiConfigured: boolean;
  }>;
  lookupSequels(input: SequelsLookupInput): Promise<SequelsLookupResult>;
}
