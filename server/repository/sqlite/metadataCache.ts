import type Database from 'better-sqlite3';
import type { MetadataCache } from '../../domain/ports.js';

export class SqliteMetadataCache implements MetadataCache {
  private readonly db: Database.Database;
  private writesSincePrune = 0;

  constructor(db: Database.Database) {
    this.db = db;
  }

  get<T>(key: string): { value: T; source: string } | null {
    const now = Date.now();
    const row = this.db
      .prepare(
        `SELECT payload_json, source, expires_at FROM metadata_cache WHERE cache_key = ?`,
      )
      .get(key) as { payload_json: string; source: string; expires_at: number } | undefined;

    if (!row) return null;
    if (row.expires_at <= now) {
      this.db.prepare(`DELETE FROM metadata_cache WHERE cache_key = ?`).run(key);
      return null;
    }

    try {
      return {
        value: JSON.parse(row.payload_json) as T,
        source: row.source,
      };
    } catch {
      this.db.prepare(`DELETE FROM metadata_cache WHERE cache_key = ?`).run(key);
      return null;
    }
  }

  set<T>(key: string, value: T, source: string, ttlMs: number): void {
    const expiresAt = Date.now() + ttlMs;
    const payload = JSON.stringify(value);
    this.db
      .prepare(
        `INSERT INTO metadata_cache (cache_key, payload_json, source, expires_at, created_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(cache_key) DO UPDATE SET
           payload_json = excluded.payload_json,
           source = excluded.source,
           expires_at = excluded.expires_at,
           created_at = datetime('now')`,
      )
      .run(key, payload, source, expiresAt);

    this.writesSincePrune += 1;
    if (this.writesSincePrune >= 25) {
      this.writesSincePrune = 0;
      this.db
        .prepare(`DELETE FROM metadata_cache WHERE expires_at <= ?`)
        .run(Date.now());
    }
  }
}
