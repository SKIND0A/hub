import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { SEED_MEDIA_ITEMS, SEED_USERS } from './seedData.js';

function resolveSqlitePath(databaseUrl?: string): string {
  const raw = (databaseUrl ?? 'file:./data/sqlite.db').trim();
  const stripped = raw.startsWith('file:') ? raw.slice(5) : raw;
  return path.isAbsolute(stripped) ? stripped : path.resolve(process.cwd(), stripped);
}

export function initDatabase(databaseUrl?: string): Database.Database {
  const dbPath = resolveSqlitePath(databaseUrl);
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      icon_type TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media_items (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      original_title TEXT,
      is_group INTEGER NOT NULL DEFAULT 0,
      parent_id TEXT REFERENCES media_items(id) ON DELETE CASCADE,
      part_order INTEGER,
      external_id TEXT,
      external_url TEXT,
      poster_url TEXT,
      poster_theme TEXT NOT NULL DEFAULT 'space',
      release_year INTEGER,
      genres TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_media_items_category ON media_items(category);
    CREATE INDEX IF NOT EXISTS idx_media_items_parent ON media_items(parent_id);

    CREATE TABLE IF NOT EXISTS user_statuses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_item_id TEXT NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
      score INTEGER,
      watched INTEGER NOT NULL DEFAULT 0,
      comment TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, media_item_id)
    );

    CREATE TABLE IF NOT EXISTS metadata_cache (
      cache_key TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      source TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_metadata_cache_expires ON metadata_cache(expires_at);
  `);

  // Safe migration for existing databases created before user_statuses.comment
  const statusCols = db.prepare('PRAGMA table_info(user_statuses)').all() as Array<{ name: string }>;
  if (!statusCols.some((c) => c.name === 'comment')) {
    db.exec('ALTER TABLE user_statuses ADD COLUMN comment TEXT');
  }

  seedClubDataIfNeeded(db);
  return db;
}

const SEED_VERSION_KEY = 'seed_club_v2';

function seedClubDataIfNeeded(db: Database.Database): void {
  const applied = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(SEED_VERSION_KEY) as { value: string } | undefined;

  if (applied?.value === '1') {
    return;
  }

  const defaultPass = process.env.DEFAULT_SEED_PASSWORD || '1234';
  const passwordHash = bcrypt.hashSync(defaultPass, 10);

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, username, display_name, password_hash, icon_type, accent_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const findExistingMedia = db.prepare(`
    SELECT id FROM media_items
    WHERE category = ? AND parent_id IS NULL AND LOWER(TRIM(title)) = LOWER(TRIM(?))
    LIMIT 1
  `);

  const insertMedia = db.prepare(`
    INSERT OR IGNORE INTO media_items (
      id, category, title, original_title, is_group, parent_id, part_order,
      external_id, external_url, poster_url, poster_theme, release_year, genres
    )
    VALUES (?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, ?, ?, ?)
  `);

  const backfillMetadata = db.prepare(`
    UPDATE media_items
    SET
      original_title = COALESCE(NULLIF(original_title, ''), ?),
      external_id = COALESCE(NULLIF(external_id, ''), ?),
      external_url = COALESCE(NULLIF(external_url, ''), ?),
      poster_url = COALESCE(NULLIF(poster_url, ''), ?),
      release_year = COALESCE(release_year, ?),
      genres = CASE WHEN genres = '' OR genres IS NULL THEN ? ELSE genres END,
      poster_theme = CASE WHEN poster_url IS NULL AND ? IS NOT NULL THEN ? ELSE poster_theme END
    WHERE id = ?
  `);

  const insertStatus = db.prepare(`
    INSERT OR IGNORE INTO user_statuses (id, user_id, media_item_id, score, watched, comment)
    VALUES (?, ?, ?, ?, 1, ?)
  `);

  const markApplied = db.prepare(`
    INSERT INTO app_meta (key, value) VALUES (?, '1')
    ON CONFLICT(key) DO UPDATE SET value = '1'
  `);

  const runSeed = db.transaction(() => {
    for (const user of SEED_USERS) {
      insertUser.run(
        user.id,
        user.username,
        user.displayName,
        passwordHash,
        user.iconType,
        user.accentColor,
      );
    }

    for (const item of SEED_MEDIA_ITEMS) {
      const existing = findExistingMedia.get(item.category, item.title) as
        | { id: string }
        | undefined;
      const mediaId = existing?.id ?? item.id;

      if (!existing) {
        insertMedia.run(
          mediaId,
          item.category,
          item.title,
          item.originalTitle ?? null,
          item.externalId ?? null,
          item.externalUrl ?? null,
          item.posterUrl ?? null,
          item.posterTheme,
          item.releaseYear ?? null,
          item.genres,
        );
      } else {
        backfillMetadata.run(
          item.originalTitle ?? null,
          item.externalId ?? null,
          item.externalUrl ?? null,
          item.posterUrl ?? null,
          item.releaseYear ?? null,
          item.genres,
          item.posterUrl ?? null,
          item.posterTheme,
          mediaId,
        );
      }

      if (item.statuses) {
        for (const [userId, entry] of Object.entries(item.statuses)) {
          if (!entry || entry.score === null) continue;
          insertStatus.run(
            `st_${mediaId}_${userId}`,
            userId,
            mediaId,
            entry.score,
            entry.comment ?? null,
          );
        }
      }
    }

    markApplied.run(SEED_VERSION_KEY);
  });

  runSeed();

  // Flush WAL into main sqlite.db file so copying data/sqlite.db directly also includes all seeded rows
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore checkpoint contention errors
  }
}

export function createDatabaseSnapshot(db: Database.Database): string {
  const filename = `kinohub-sqlite-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`;
  const tempPath = path.join(os.tmpdir(), filename);
  const escaped = tempPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  return tempPath;
}

