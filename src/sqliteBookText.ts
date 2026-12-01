import type { SQLiteDatabase } from 'expo-sqlite';
import type { BookTextReader, PassageText } from './bookRepository';

export function sqliteBookText(database: Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync' | 'closeAsync'>): BookTextReader {
  return {
    readAt: position => database.getFirstAsync<PassageText>(
      'SELECT en, hi, sa FROM passages WHERE position = ?', position,
    ),
    async readWindow(start, end) {
      const rows = await database.getAllAsync<PassageText & {position: number}>(
        'SELECT position, en, hi, sa FROM passages WHERE position BETWEEN ? AND ?', start, end,
      );
      return Object.fromEntries(rows.map(({position, ...text}) => [position, text]));
    },
    async readSaved(ids) {
      const result: Record<string, PassageText> = {};
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        const rows = await database.getAllAsync<PassageText & {id: string}>(
          `SELECT id, en, hi, sa FROM passages WHERE id IN (${chunk.map(() => '?').join(',')})`, [...chunk],
        );
        for (const {id, ...text} of rows) result[id] = text;
      }
      return result;
    },
    close: () => database.closeAsync(),
  };
}
