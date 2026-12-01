import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { GITA_BOOK_ID, passages as gitaPassages, migrateLegacyPassageId } from './book';
import { CHAPTER_POSITION_PREFIX, legacyGitaPositionCopies } from './readingProgress';
import { CREATE_READING_SYNC } from './readingSync';
import { CREATE_REPORT_QUEUE, migrateTranslationReportQueue } from './translationReports';
import { MOVE_LEGACY_NOTES_SQL } from './verseAnnotations';

let connection: Promise<SQLiteDatabase> | undefined;
let writes: Promise<unknown> = Promise.resolve();

async function initialize() {
  const database = await openDatabaseAsync('kgram.db');
  try {
    await database.withTransactionAsync(async () => {
      await database.execAsync('CREATE TABLE IF NOT EXISTS saves (id TEXT PRIMARY KEY NOT NULL, note TEXT NOT NULL DEFAULT ""); CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
      // Preserve the previous edition's bookmarks and positions using their first verse.
      // Keep the original records intact, and only migrate once so removed saves stay removed.
      const migration = await database.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'gita-trust-migrated'");
      if (!migration) {
        const oldSaves = await database.getAllAsync<{id: string; note: string}>("SELECT id, note FROM saves WHERE id LIKE 'gita-1972:%'");
        for (const row of oldSaves) {
          const id = migrateLegacyPassageId(row.id);
          if (id) await database.runAsync('INSERT OR IGNORE INTO saves (id, note) VALUES (?, ?)', id, row.note);
        }
        const oldPositions = await database.getAllAsync<{key: string; value: string}>("SELECT key, value FROM settings WHERE key = 'position' OR key LIKE ?", `${CHAPTER_POSITION_PREFIX}%`);
        for (const row of oldPositions) {
          const id = migrateLegacyPassageId(row.value);
          if (id) await database.runAsync('UPDATE settings SET value = ? WHERE key = ?', id, row.key);
        }
        // The old app used 'hi' to represent Sanskrit.
        await database.runAsync("UPDATE settings SET value = 'sa' WHERE key = 'language' AND value = 'hi'");
        await database.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('gita-trust-migrated', '1')");
      }
      await database.execAsync(MOVE_LEGACY_NOTES_SQL + CREATE_REPORT_QUEUE + CREATE_READING_SYNC);
      await migrateTranslationReportQueue(database);
      // Migrate existing Gita progress without overwriting newer book-scoped values.
      const scopedMigration = await database.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'book-progress-migrated'");
      if (!scopedMigration) {
        const oldPosition = await database.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'position'");
        const oldChapters = await database.getAllAsync<{key: string; value: string}>('SELECT key, value FROM settings WHERE key LIKE ?', `${CHAPTER_POSITION_PREFIX}%`);
        for (const row of legacyGitaPositionCopies(GITA_BOOK_ID, gitaPassages, oldPosition?.value, oldChapters)) {
          await database.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', row.key, row.value);
        }
        await database.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('book-progress-migrated', '1')");
      }
    });
    return database;
  } catch (error) {
    await database.closeAsync().catch(() => {});
    throw error;
  }
}

export function openAppDatabase(): Promise<SQLiteDatabase> {
  connection ??= initialize().catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export function writeAppDatabase<T>(write: (database: SQLiteDatabase) => Promise<T>): Promise<T> {
  const result = writes.then(() => openAppDatabase()).then(write);
  writes = result.catch(() => {});
  return result;
}

export function saveAppSetting(key: string, value: string) {
  return writeAppDatabase(async database => {
    await database.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
  });
}
