import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { SEED_MEDIA_ITEMS, SEED_SERIES, SEED_USERS } from './seedData.js';

export interface DatabaseBackupInfo {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

const BACKUP_FILE_RE = /^kinohub-backup-\d{8}-\d{6}(?:-[a-z0-9]+)?\.db$/;
const MAX_BACKUPS_TO_KEEP = 20;

export function resolveSqlitePath(databaseUrl?: string): string {
  const raw = (databaseUrl ?? 'file:./data/sqlite.db').trim();
  const stripped = raw.startsWith('file:') ? raw.slice(5) : raw;
  return path.isAbsolute(stripped) ? stripped : path.resolve(process.cwd(), stripped);
}

export function resolveBackupDir(databaseUrl?: string): string {
  const envDir = process.env.BACKUP_DIR?.trim();
  if (envDir) {
    return path.isAbsolute(envDir) ? envDir : path.resolve(process.cwd(), envDir);
  }
  return path.join(path.dirname(resolveSqlitePath(databaseUrl)), 'backups');
}

export function checkpointDatabase(
  db: Database.Database,
  mode: 'PASSIVE' | 'TRUNCATE' = 'TRUNCATE',
): void {
  try {
    db.pragma(`wal_checkpoint(${mode})`);
  } catch {
    // Ignore busy contention during best-effort checkpoint
  }
}

export function initDatabase(databaseUrl?: string): Database.Database {
  const dbPath = resolveSqlitePath(databaseUrl);
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('busy_timeout = 10000');
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  db.pragma('wal_autocheckpoint = 100');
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
      name_color TEXT,
      avatar_url TEXT,
      avatar_data BLOB,
      avatar_mime TEXT,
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

  // Safe migrations for existing databases
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has('name_color')) {
    db.exec('ALTER TABLE users ADD COLUMN name_color TEXT');
  }
  if (!userColNames.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
  }
  if (!userColNames.has('avatar_data')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_data BLOB');
  }
  if (!userColNames.has('avatar_mime')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_mime TEXT');
  }

  const statusCols = db.prepare('PRAGMA table_info(user_statuses)').all() as Array<{ name: string }>;
  if (!statusCols.some((c) => c.name === 'comment')) {
    db.exec('ALTER TABLE user_statuses ADD COLUMN comment TEXT');
  }

  seedClubDataIfNeeded(db);
  return db;
}

const SEED_VERSION_KEY = 'seed_club_v2';
const SEED_SERIES_VERSION_KEY = 'seed_series_v3';

function seedClubDataIfNeeded(db: Database.Database): void {
  const applied = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(SEED_VERSION_KEY) as { value: string } | undefined;

  if (applied?.value === '1') {
    replaceSeriesWithCleanSeedIfNeeded(db);
    return;
  }

  // Never overwrite or re-seed an existing non-empty database (e.g. created by the Go backend)
  const existingCounts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS usersCount,
        (SELECT COUNT(*) FROM media_items) AS mediaCount`,
    )
    .get() as { usersCount: number; mediaCount: number };

  if (existingCounts.usersCount > 0 && existingCounts.mediaCount > 0) {
    const markExisting = db.prepare(`
      INSERT INTO app_meta (key, value) VALUES (?, '1')
      ON CONFLICT(key) DO UPDATE SET value = '1'
    `);
    markExisting.run(SEED_VERSION_KEY);
    markExisting.run(SEED_SERIES_VERSION_KEY);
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
    markApplied.run(SEED_SERIES_VERSION_KEY);
  });

  runSeed();

  // Flush WAL into main sqlite.db file so copying data/sqlite.db directly also includes all seeded rows
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore checkpoint contention errors
  }
}

function replaceSeriesWithCleanSeedIfNeeded(db: Database.Database): void {
  const applied = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(SEED_SERIES_VERSION_KEY) as { value: string } | undefined;

  if (applied?.value === '1') {
    return;
  }

  const deleteSeries = db.prepare(`DELETE FROM media_items WHERE category = 'SERIES'`);

  const insertMedia = db.prepare(`
    INSERT INTO media_items (
      id, category, title, original_title, is_group, parent_id, part_order,
      external_id, external_url, poster_url, poster_theme, release_year, genres
    )
    VALUES (?, 'SERIES', ?, ?, 0, NULL, NULL, ?, ?, ?, ?, ?, ?)
  `);

  const insertStatus = db.prepare(`
    INSERT OR IGNORE INTO user_statuses (id, user_id, media_item_id, score, watched, comment)
    VALUES (?, ?, ?, ?, 1, ?)
  `);

  const markApplied = db.prepare(`
    INSERT INTO app_meta (key, value) VALUES (?, '1')
    ON CONFLICT(key) DO UPDATE SET value = '1'
  `);

  const runReplace = db.transaction(() => {
    deleteSeries.run();

    for (const item of SEED_SERIES) {
      insertMedia.run(
        item.id,
        item.title,
        item.originalTitle ?? null,
        item.externalId ?? null,
        item.externalUrl ?? null,
        item.posterUrl ?? null,
        item.posterTheme,
        item.releaseYear ?? null,
        item.genres,
      );

      if (item.statuses) {
        for (const [userId, entry] of Object.entries(item.statuses)) {
          if (!entry || entry.score === null) continue;
          insertStatus.run(
            `st_${item.id}_${userId}`,
            userId,
            item.id,
            entry.score,
            entry.comment ?? null,
          );
        }
      }
    }

    markApplied.run(SEED_SERIES_VERSION_KEY);
  });

  runReplace();

  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore checkpoint contention errors
  }
}

export function createDatabaseSnapshot(db: Database.Database): string {
  checkpointDatabase(db, 'PASSIVE');
  const filename = `kinohub-sqlite-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`;
  const tempPath = path.join(os.tmpdir(), filename);
  const escaped = tempPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  return tempPath;
}

function formatBackupTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function resolveBackupFilePath(backupDir: string, filename: string): string | null {
  if (!BACKUP_FILE_RE.test(filename)) {
    return null;
  }
  const baseDir = path.resolve(backupDir);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function listDatabaseBackups(backupDir: string): DatabaseBackupInfo[] {
  const baseDir = path.resolve(backupDir);
  if (!fs.existsSync(baseDir)) {
    return [];
  }
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  const result: DatabaseBackupInfo[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !BACKUP_FILE_RE.test(entry.name)) continue;
    const fullPath = path.resolve(baseDir, entry.name);
    if (!fullPath.startsWith(baseDir + path.sep)) continue;
    try {
      const stat = fs.statSync(fullPath);
      result.push({
        name: entry.name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      });
    } catch {
      // Ignore vanished files
    }
  }
  result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return result;
}

function pruneOldBackups(backupDir: string, maxKeep = MAX_BACKUPS_TO_KEEP): void {
  const backups = listDatabaseBackups(backupDir);
  if (backups.length <= maxKeep) return;
  for (const old of backups.slice(maxKeep)) {
    const target = resolveBackupFilePath(backupDir, old.name);
    if (target) {
      try {
        fs.unlinkSync(target);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

export function createDatabaseBackup(
  db: Database.Database,
  backupDir: string,
  tag: 'auto' | 'manual' = 'manual',
): DatabaseBackupInfo {
  const baseDir = path.resolve(backupDir);
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  checkpointDatabase(db, 'PASSIVE');

  const now = new Date();
  const suffix = tag === 'auto' ? 'auto' : 'manual';
  let filename = `kinohub-backup-${formatBackupTimestamp(now)}-${suffix}.db`;
  let finalPath = path.resolve(baseDir, filename);
  if (fs.existsSync(finalPath)) {
    filename = `kinohub-backup-${formatBackupTimestamp(now)}-${suffix}${crypto.randomBytes(2).toString('hex')}.db`;
    finalPath = path.resolve(baseDir, filename);
  }

  const tmpPath = `${finalPath}.tmp-${crypto.randomBytes(3).toString('hex')}`;
  const escaped = tmpPath.replace(/'/g, "''");
  try {
    db.exec(`VACUUM INTO '${escaped}'`);
    fs.renameSync(tmpPath, finalPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }

  pruneOldBackups(baseDir, MAX_BACKUPS_TO_KEEP);
  const stat = fs.statSync(finalPath);
  return {
    name: filename,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
}

export function deleteDatabaseBackup(backupDir: string, filename: string): boolean {
  const target = resolveBackupFilePath(backupDir, filename);
  if (!target || !fs.existsSync(target)) {
    return false;
  }
  fs.unlinkSync(target);
  return true;
}

export function startAutoBackupScheduler(
  db: Database.Database,
  backupDir: string,
  intervalHours = 6,
): () => void {
  const intervalMs = Math.max(1, intervalHours) * 60 * 60 * 1000;

  const ensureRecentBackup = () => {
    try {
      const existing = listDatabaseBackups(backupDir);
      const latestTs = existing[0] ? Date.parse(existing[0].createdAt) : 0;
      if (!latestTs || Date.now() - latestTs >= intervalMs) {
        createDatabaseBackup(db, backupDir, 'auto');
      }
    } catch (err) {
      console.error('[Backup] Auto-backup failed:', err);
    }
  };

  const startupTimer = setTimeout(ensureRecentBackup, 5_000);
  startupTimer.unref();

  const periodicTimer = setInterval(() => {
    try {
      createDatabaseBackup(db, backupDir, 'auto');
    } catch (err) {
      console.error('[Backup] Scheduled backup failed:', err);
    }
  }, intervalMs);
  periodicTimer.unref();

  return () => {
    clearTimeout(startupTimer);
    clearInterval(periodicTimer);
  };
}


