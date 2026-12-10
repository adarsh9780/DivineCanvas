import type { SQLiteDatabase } from 'expo-sqlite';
import type { BookTextReader, PassageMatch, PassageText } from './bookRepository';

export function sqliteBookText(database: Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync' | 'closeAsync'>): BookTextReader {
  return {
    search: query => database.getAllAsync<PassageMatch>(
      `WITH needle AS (SELECT lower(?) AS value),
        matches AS (
          SELECT id, position, CASE
            WHEN instr(lower(en), value) > 0 THEN 'en'
            WHEN instr(lower(hi), value) > 0 THEN 'hi'
            WHEN instr(lower(sa), value) > 0 THEN 'sa'
          END AS language
          FROM passages, needle
        ), excerpts AS (
          SELECT matches.id, matches.position, language,
            CASE language WHEN 'en' THEN en WHEN 'hi' THEN hi ELSE sa END AS text
          FROM matches JOIN passages USING (position)
          WHERE language IS NOT NULL ORDER BY matches.position LIMIT 12
        )
        SELECT id, language, substr(text, max(1, instr(lower(text), value) - 45), 150) AS excerpt
        FROM excerpts, needle ORDER BY position`,
      query,
    ),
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
