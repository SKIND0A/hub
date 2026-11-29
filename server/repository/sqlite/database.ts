import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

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
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, media_item_id)
    );
  `);

  seedAdminIfEmpty(db);
  return db;
}

function seedAdminIfEmpty(db: Database.Database): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as {
    count: number;
  };
  if (existingUsers.count > 0) {
    return;
  }

  const defaultPass = process.env.DEFAULT_SEED_PASSWORD || '1234';
  const passwordHash = bcrypt.hashSync(defaultPass, 10);

  db.prepare(`
    INSERT INTO users (id, username, display_name, password_hash, icon_type, accent_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('usr_serega', 'serega', 'Сережа', passwordHash, 'green_check_box', '#22C55E');
}
