import type {
  IconType,
  MediaCategory,
  MediaItem,
  MetadataLookupResult,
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
  upsertStatus(userId: string, mediaItemId: string, score: number | null): UserStatus;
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

export interface MetadataProvider {
  lookup(query: string, category: MediaCategory): Promise<{
    results: MetadataLookupResult[];
    apiConfigured: boolean;
  }>;
}
