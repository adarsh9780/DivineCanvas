import { useEffect, useState } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Book } from './book';
import { loadAccountSession } from './accountSession';
import type { ReadingProgressCoordinator } from './readingProgressCoordinator';
import type { ReadingProgressStore } from './readingProgressStore';
import { collectReadingPositions, readingSyncAvailable, readingSyncPreferenceKey, READING_SYNC_INTERVAL, RECORD_SYNC_POSITION } from './readingSync';

type Options = {
  db: {readonly current: SQLiteDatabase | null};
  ready: boolean;
  appActive: boolean;
  profileUserId: string | undefined;
  books: Book[];
  setting(key: string, value: string): Promise<void>;
  createProgressStore(database: SQLiteDatabase): ReadingProgressStore;
  progress: ReadingProgressCoordinator;
};

export function useReadingPositionSync({
  db, ready, appActive, profileUserId, books, setting, createProgressStore,
  progress,
}: Options) {
  const [syncUser, setSyncUser] = useState<string | null>(null);
  const readingSyncEnabled = !!profileUserId && syncUser === profileUserId;

  useEffect(() => {
    const database = db.current;
    if (!ready || !profileUserId || !database || !readingSyncAvailable) return;
    let active = true;
    void database.getFirstAsync<{value: string}>('SELECT value FROM settings WHERE key = ?', readingSyncPreferenceKey(profileUserId))
      .then(row => { if (active) setSyncUser(row?.value === 'true' ? profileUserId : null); })
      .catch(() => {});
    return () => { active = false; };
  }, [db, ready, profileUserId]);

  async function setReadingSync(value: boolean) {
    if (!profileUserId || !db.current) return;
    await setting(readingSyncPreferenceKey(profileUserId), String(value));
    setSyncUser(value ? profileUserId : null);
  }

  useEffect(() => {
    const database = db.current;
    if (!ready || !appActive || !readingSyncEnabled || !profileUserId || !database) return;
    const lifecycle = new AbortController();
    let busy = false;
    async function sync() {
      if (busy || lifecycle.signal.aborted || !database || !profileUserId) return;
      busy = true;
      try {
        const session = await loadAccountSession();
        if (session?.userId !== profileUserId || lifecycle.signal.aborted) return;
        await progress.settled();
        if (lifecycle.signal.aborted) return;
        const positions = await collectReadingPositions(database, session, profileUserId, lifecycle.signal);
        for (const remote of positions) {
          if (lifecycle.signal.aborted) return;
          const book = books.find(item => item.id === remote.bookId);
          const passage = book?.passages.at(book.passages.indexOfId(remote.passageId));
          if (!book || !passage) continue;
          await progress.mergeRemote({bookId:book.id,chapter:passage.chapter,passageId:passage.id}, lifecycle.signal,
            async () => {
              const saved = await database.getFirstAsync<{updatedAt:number}>(
                'SELECT updatedAt FROM reading_sync WHERE userId = ? AND bookId = ?', profileUserId, book.id,
              );
              return !saved || saved.updatedAt < remote.updatedAt;
            }, async () => {
              await createProgressStore(database).save(book.id, passage.chapter, passage.id);
              await database.runAsync(RECORD_SYNC_POSITION, profileUserId, book.id, passage.id, remote.updatedAt, 0);
            });
        }
      } catch {
        // Local reading remains available. Pending changes are retried on the next tick or foreground.
      } finally { busy = false; }
    }
    void sync();
    const timer = setInterval(() => void sync(), READING_SYNC_INTERVAL);
    return () => { lifecycle.abort(); clearInterval(timer); };
  }, [db, ready, appActive, readingSyncEnabled, profileUserId, books, createProgressStore, progress]);

  return {readingSyncEnabled, setReadingSync};
}
