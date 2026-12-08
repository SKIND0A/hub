import crypto from 'crypto';
import type Database from 'better-sqlite3';
import type {
  IconType,
  MediaCategory,
  MediaItem,
  PosterTheme,
  User,
  UserStatus,
} from '../../domain/entities.js';
import type {
  CreateMediaItemInput,
  CreateUserInput,
  MediaRepository,
  UpdateUserProfileInput,
  UserRepository,
} from '../../domain/ports.js';

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  icon_type: string;
  accent_color: string;
  name_color: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface MediaRow {
  id: string;
  category: string;
  title: string;
  original_title: string | null;
  is_group: number;
  parent_id: string | null;
  part_order: number | null;
  external_id: string | null;
  external_url: string | null;
  poster_url: string | null;
  poster_theme: string;
  release_year: number | null;
  genres: string;
  created_at: string;
}

interface StatusRow {
  id: string;
  user_id: string;
  media_item_id: string;
  score: number | null;
  watched: number;
  comment: string | null;
  updated_at: string;
}

const USER_PUBLIC_COLUMNS =
  'id, username, display_name, password_hash, icon_type, accent_color, name_color, avatar_url, created_at';

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    passwordHash: row.password_hash,
    iconType: row.icon_type as IconType,
    accentColor: row.accent_color,
    nameColor: row.name_color ?? null,
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at,
  };
}

function mapMediaRow(row: MediaRow): MediaItem {
  return {
    id: row.id,
    category: row.category as MediaCategory,
    title: row.title,
    originalTitle: row.original_title,
    isGroup: row.is_group === 1,
    parentId: row.parent_id,
    partOrder: row.part_order,
    externalId: row.external_id,
    externalUrl: row.external_url,
    posterUrl: row.poster_url,
    posterTheme: (row.poster_theme || 'space') as PosterTheme,
    releaseYear: row.release_year,
    genres: row.genres,
    createdAt: row.created_at,
  };
}

function mapStatusRow(row: StatusRow): UserStatus {
  return {
    id: row.id,
    userId: row.user_id,
    mediaItemId: row.media_item_id,
    score: row.score,
    watched: row.watched === 1,
    comment: row.comment ?? null,
    updatedAt: row.updated_at,
  };
}

export class SqliteUserRepository implements UserRepository {
  private readonly db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  findAll(): User[] {
    const rows = this.db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users ORDER BY rowid ASC`)
      .all() as UserRow[];
    return rows.map(mapUserRow);
  }

  findById(id: string): User | null {
    const row = this.db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ?`)
      .get(id) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }

  findByUsername(username: string): User | null {
    const row = this.db
      .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE lower(username) = lower(?)`)
      .get(username) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }

  create(input: CreateUserInput): User {
    this.db
      .prepare(
        `INSERT INTO users (id, username, display_name, password_hash, icon_type, accent_color, name_color)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.id,
        input.username,
        input.displayName,
        input.passwordHash,
        input.iconType,
        input.accentColor,
        input.nameColor ?? null,
      );
    const created = this.findById(input.id);
    if (!created) {
      throw new Error('Failed to retrieve created user');
    }
    try {
      this.db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Best-effort flush
    }
    return created;
  }

  updateProfile(id: string, input: UpdateUserProfileInput): User | null {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.displayName !== undefined) {
      setClauses.push('display_name = ?');
      values.push(input.displayName);
    }
    if (input.iconType !== undefined) {
      setClauses.push('icon_type = ?');
      values.push(input.iconType);
    }
    if (input.accentColor !== undefined) {
      setClauses.push('accent_color = ?');
      values.push(input.accentColor);
    }
    if (input.nameColor !== undefined) {
      setClauses.push('name_color = ?');
      values.push(input.nameColor);
    }
    if (input.avatarUrl !== undefined) {
      setClauses.push('avatar_url = ?');
      values.push(input.avatarUrl);
    }
    if (input.avatarData !== undefined) {
      setClauses.push('avatar_data = ?');
      values.push(input.avatarData);
    }
    if (input.avatarMime !== undefined) {
      setClauses.push('avatar_mime = ?');
      values.push(input.avatarMime);
    }

    if (setClauses.length > 0) {
      values.push(id);
      this.db
        .prepare(`UPDATE users SET ${setClauses.join(', ')} WHERE id = ?`)
        .run(...values);
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch {
        // Best-effort flush
      }
    }

    return this.findById(id);
  }

  findAvatarById(id: string): { data: Buffer; mime: string } | null {
    const row = this.db
      .prepare('SELECT avatar_data, avatar_mime FROM users WHERE id = ?')
      .get(id) as { avatar_data: Buffer | null; avatar_mime: string | null } | undefined;
    if (!row || !row.avatar_data || !row.avatar_mime) {
      return null;
    }
    return {
      data: Buffer.isBuffer(row.avatar_data) ? row.avatar_data : Buffer.from(row.avatar_data),
      mime: row.avatar_mime,
    };
  }

  updatePassword(id: string, passwordHash: string): boolean {
    const info = this.db
      .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .run(passwordHash, id);
    if (info.changes > 0) {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch {
        // Best-effort flush
      }
    }
    return info.changes > 0;
  }

  deleteById(id: string): boolean {
    const info = this.db.prepare('DELETE FROM users WHERE id = ?').run(id);
    if (info.changes > 0) {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch {
        // Best-effort flush
      }
    }
    return info.changes > 0;
  }
}

export class SqliteMediaRepository implements MediaRepository {
  private readonly db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  findAll(): MediaItem[] {
    const rows = this.db
      .prepare('SELECT * FROM media_items ORDER BY rowid ASC')
      .all() as MediaRow[];
    return rows.map(mapMediaRow);
  }

  findByCategory(category: MediaCategory): MediaItem[] {
    const rows = this.db
      .prepare('SELECT * FROM media_items WHERE category = ? ORDER BY rowid ASC')
      .all(category) as MediaRow[];
    return rows.map(mapMediaRow);
  }

  findById(id: string): MediaItem | null {
    const row = this.db
      .prepare('SELECT * FROM media_items WHERE id = ?')
      .get(id) as MediaRow | undefined;
    return row ? mapMediaRow(row) : null;
  }

  findByExternalId(externalId: string, category: MediaCategory): MediaItem | null {
    const row = this.db
      .prepare('SELECT * FROM media_items WHERE external_id = ? AND category = ?')
      .get(externalId, category) as MediaRow | undefined;
    return row ? mapMediaRow(row) : null;
  }

  create(input: CreateMediaItemInput): MediaItem {
    this.db
      .prepare(
        `INSERT INTO media_items (
          id, category, title, original_title, is_group, parent_id, part_order,
          external_id, external_url, poster_url, poster_theme, release_year, genres
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.id,
        input.category,
        input.title,
        input.originalTitle ?? null,
        input.isGroup ? 1 : 0,
        input.parentId ?? null,
        input.partOrder ?? null,
        input.externalId ?? null,
        input.externalUrl ?? null,
        input.posterUrl ?? null,
        input.posterTheme ?? 'space',
        input.releaseYear ?? null,
        input.genres,
      );
    const created = this.findById(input.id);
    if (!created) {
      throw new Error('Failed to retrieve created media item');
    }
    try {
      this.db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Best-effort flush
    }
    return created;
  }

  deleteById(id: string): boolean {
    const info = this.db.prepare('DELETE FROM media_items WHERE id = ?').run(id);
    if (info.changes > 0) {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch {
        // Best-effort flush
      }
    }
    return info.changes > 0;
  }

  findAllStatuses(): UserStatus[] {
    const rows = this.db.prepare('SELECT * FROM user_statuses').all() as StatusRow[];
    return rows.map(mapStatusRow);
  }

  upsertStatus(
    userId: string,
    mediaItemId: string,
    score: number | null,
    comment?: string | null,
  ): UserStatus {
    const watched = score !== null ? 1 : 0;
    const id = `st_${crypto.randomBytes(8).toString('hex')}`;

    if (comment === undefined) {
      this.db
        .prepare(
          `INSERT INTO user_statuses (id, user_id, media_item_id, score, watched, updated_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(user_id, media_item_id) DO UPDATE SET
             score = excluded.score,
             watched = excluded.watched,
             updated_at = datetime('now')`,
        )
        .run(id, userId, mediaItemId, score, watched);
    } else {
      const normalized = comment && comment.trim() ? comment.trim() : null;
      this.db
        .prepare(
          `INSERT INTO user_statuses (id, user_id, media_item_id, score, watched, comment, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(user_id, media_item_id) DO UPDATE SET
             score = excluded.score,
             watched = excluded.watched,
             comment = excluded.comment,
             updated_at = datetime('now')`,
        )
        .run(id, userId, mediaItemId, score, watched, normalized);
    }

    const row = this.db
      .prepare('SELECT * FROM user_statuses WHERE user_id = ? AND media_item_id = ?')
      .get(userId, mediaItemId) as StatusRow;
    try {
      this.db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Best-effort flush
    }
    return mapStatusRow(row);
  }
}
