import type { SQLiteDatabase } from 'expo-sqlite';
import { appwriteAccountRequest, type AccountSession } from './accountSession';

export const READING_SYNC_INTERVAL = 5 * 60 * 1000;
const databaseId = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;
const rowsPath = `/tablesdb/${encodeURIComponent(databaseId ?? '')}/tables/reading_progress/rows`;
export const readingSyncAvailable = !!databaseId;
export const readingSyncPreferenceKey = (userId: string) => `reading-sync-enabled:${userId}`;

export const CREATE_READING_SYNC = `
CREATE TABLE IF NOT EXISTS reading_sync (
  userId TEXT NOT NULL,
  bookId TEXT NOT NULL,
  passageId TEXT NOT NULL,
  updatedAt INTEGER NOT NULL,
  dirty INTEGER NOT NULL,
  PRIMARY KEY (userId, bookId)
);`;

export type ReadingPosition = { bookId: string; passageId: string; updatedAt: number };
type LocalPosition = ReadingPosition & { dirty: number };

export const RECORD_SYNC_POSITION = `INSERT INTO reading_sync (userId, bookId, passageId, updatedAt, dirty)
VALUES (?, ?, ?, ?, ?) ON CONFLICT(userId, bookId) DO UPDATE SET
passageId = excluded.passageId, updatedAt = excluded.updatedAt, dirty = excluded.dirty
WHERE excluded.updatedAt > reading_sync.updatedAt`;

type CloudRow = { $id: string; positions?: string; data?: { positions?: string } };

export async function collectReadingPositions(
  db: SQLiteDatabase,
  session: AccountSession,
  userId: string,
  signal: AbortSignal,
): Promise<ReadingPosition[]> {
  const values = await db.getAllAsync<LocalPosition>(
    'SELECT bookId, passageId, updatedAt, dirty FROM reading_sync WHERE userId = ?', userId,
  );
  const attemptKey = `reading-sync-attempt:${userId}`;
  const now = Date.now();
  if (values.some(position => position.dirty)) {
    const deviceKey = `reading-sync-device:${userId}`;
    await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, lower(hex(randomblob(16))))', deviceKey);
    const device = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', deviceKey);
    if (!device || signal.aborted) return [];
    const attempt = await db.runAsync(
      `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value
       WHERE CAST(excluded.value AS INTEGER) - CAST(settings.value AS INTEGER) >= ?`,
      attemptKey, String(now), READING_SYNC_INTERVAL,
    );
    if (attempt.changes && !signal.aborted) {
      const positions = values.map(({ bookId, passageId, updatedAt }) => ({ bookId, passageId, updatedAt }));
      const permissions = ['read','update','delete'].map(action => `${action}("user:${userId}")`);
      await appwriteAccountRequest(`${rowsPath}/${device.value}`, 'PUT', { data: { positions: JSON.stringify(positions) }, permissions }, session.cookies, 12_000, signal);
      for (const position of values) {
        if (position.dirty) await db.runAsync(
          'UPDATE reading_sync SET dirty = 0 WHERE userId = ? AND bookId = ? AND updatedAt = ?',
          userId, position.bookId, position.updatedAt,
        );
      }
    }
  }
  const latest = new Map<string, ReadingPosition>();
  let cursor: string | undefined;
  do {
    const query = new URLSearchParams();
    query.append('queries[]', JSON.stringify({ method: 'limit', values: [100] }));
    if (cursor) query.append('queries[]', JSON.stringify({ method: 'cursorAfter', values: [cursor] }));
    const response = await appwriteAccountRequest(`${rowsPath}?${query}`, 'GET', undefined, session.cookies, 12_000, signal);
    const { rows }: { rows: CloudRow[] } = await response.json();
    for (const row of rows) {
      mergeReadingPositions(latest, row.data?.positions ?? row.positions);
    }
    cursor = rows.length === 100 ? rows.at(-1)?.$id : undefined;
  } while (cursor && !signal.aborted);
  return [...latest.values()];
}

function mergeReadingPositions(latest: Map<string, ReadingPosition>, value?: string) {
  if (typeof value !== 'string') return;
  let positions: unknown;
  try { positions = JSON.parse(value); } catch { return; }
  if (!Array.isArray(positions)) return;
  for (const position of positions) {
    if (!position || typeof position.bookId !== 'string' || typeof position.passageId !== 'string'
      || !Number.isSafeInteger(position.updatedAt) || position.updatedAt <= 0) continue;
    const previous = latest.get(position.bookId);
    if (!previous || position.updatedAt > previous.updatedAt) latest.set(position.bookId, position);
  }
}
