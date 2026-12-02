import type { SQLiteDatabase } from 'expo-sqlite';
import { bookPositionKey, chapterPositionKey, SAVE_POSITION_SQL } from './readingProgress';

export type ProgressSnapshot = {
  allPositions: Record<string, Record<number, string>>;
  allLast: Record<string, string>;
};

export interface ReadingProgressStore {
  load(): Promise<ProgressSnapshot>;
  save(bookId: string, chapter: number, passageId: string): Promise<void>;
}

export function sqliteReadingProgress(database: Pick<SQLiteDatabase, 'getAllAsync' | 'runAsync'>): ReadingProgressStore {
  return {
    async load() {
      const allPositions: Record<string, Record<number, string>> = {};
      const allLast: Record<string, string> = {};
      const positionRows = await database.getAllAsync<{key:string;value:string}>(
        "SELECT key,value FROM settings WHERE key LIKE 'book-position:%' OR key LIKE 'chapter-position:%'",
      );
      for (const {key,value} of positionRows) {
        const book = /^book-position:([a-z0-9-]+)$/.exec(key);
        if (book && value.startsWith(book[1] + ':')) allLast[book[1]] = value;
        const chapter = /^chapter-position:([a-z0-9-]+):([1-9][0-9]*)$/.exec(key);
        if (chapter && value.startsWith(chapter[1] + ':')) {
          (allPositions[chapter[1]] ??= {})[Number(chapter[2])] = value;
        }
      }
      return {allPositions, allLast};
    },
    async save(bookId, chapter, passageId) {
      await database.runAsync(SAVE_POSITION_SQL, bookPositionKey(bookId), passageId, chapterPositionKey(bookId, chapter), passageId);
    },
  };
}
