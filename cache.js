import { DatabaseSync } from 'node:sqlite';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(join(__dirname, 'cache.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS cache (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_expires ON cache(expires_at);
`);

// Clean expired entries on startup
db.prepare('DELETE FROM cache WHERE expires_at < ?').run(Date.now());

const getStmt = db.prepare('SELECT value, expires_at FROM cache WHERE key = ?');
const setStmt = db.prepare('INSERT OR REPLACE INTO cache (key, value, expires_at) VALUES (?, ?, ?)');

export function cacheGet(key) {
  const row = getStmt.get(key);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM cache WHERE key = ?').run(key);
    return null;
  }
  return JSON.parse(row.value);
}

export function cacheSet(key, value, ttlSeconds) {
  setStmt.run(key, JSON.stringify(value), Date.now() + ttlSeconds * 1000);
}

export function cacheStats() {
  const total = db.prepare('SELECT COUNT(*) as n FROM cache').get().n;
  const active = db.prepare('SELECT COUNT(*) as n FROM cache WHERE expires_at >= ?').get(Date.now()).n;
  return { total, active };
}
