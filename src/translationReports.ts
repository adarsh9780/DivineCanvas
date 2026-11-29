import type { SQLiteDatabase } from 'expo-sqlite';
import type { ReadingLanguage } from './book';

export const REPORT_MAX_LENGTH = 1000;

export type TranslationReport = {
  bookId: string;
  passageId: string;
  language: ReadingLanguage;
  edition: string;
  message: string;
};

const origin = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT;
const project = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
const databaseId = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;
const reportsTableId = process.env.EXPO_PUBLIC_APPWRITE_REPORTS_TABLE_ID;
const translationReportsURL = origin?.startsWith('https://') && project && databaseId && reportsTableId
  ? `${origin.replace(/\/$/, '')}/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(reportsTableId)}/rows`
  : null;

export const translationReportsEnabled = translationReportsURL !== null;

export const CREATE_REPORT_QUEUE = `
  CREATE TABLE IF NOT EXISTS translation_report_queue (
    id TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL,
    rejected INTEGER NOT NULL DEFAULT 0
  );
`;

export async function queueTranslationReport(database: SQLiteDatabase, report: TranslationReport) {
  const message = report.message.trim();
  if (!message || message.length > REPORT_MAX_LENGTH) throw new Error('Invalid report length');
  const row = await database.getFirstAsync<{ id: string }>(
    'INSERT INTO translation_report_queue (id, payload) VALUES (lower(hex(randomblob(16))), ?) RETURNING id',
    JSON.stringify({ ...report, message }),
  );
  if (!row) throw new Error('Could not save report');
  return row.id;
}

let flushing = false;
export async function flushTranslationReports(database: SQLiteDatabase, reportId?: string): Promise<'sent' | 'queued' | 'rejected'> {
  if (!translationReportsURL || !project || flushing) return 'queued';
  flushing = true;
  try {
    const batch = reportId
      ? await database.getAllAsync<{ id: string; payload: string }>(
        'SELECT id, payload FROM translation_report_queue WHERE id = ? AND rejected = 0', reportId,
      )
      : await database.getAllAsync<{ id: string; payload: string }>(
        'SELECT id, payload FROM translation_report_queue WHERE rejected = 0 ORDER BY rowid LIMIT 10',
      );
    for (const { id, payload } of batch) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(translationReportsURL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Appwrite-Project': project },
          body: JSON.stringify({ rowId: id, data: JSON.parse(payload), permissions: [] }),
          signal: controller.signal,
        });
        const error = response.status === 409 ? await response.json() : null;
        if (response.ok || error?.type === 'row_already_exists' || error?.type === 'document_already_exists') {
          await database.runAsync('DELETE FROM translation_report_queue WHERE id = ?', id);
          if (reportId) return 'sent';
        } else if (response.status === 400 && (await response.json()).type === 'row_invalid_structure') {
          await database.runAsync('UPDATE translation_report_queue SET rejected = 1 WHERE id = ?', id);
          if (reportId) return 'rejected';
        } else {
          break;
        }
      } catch {
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
  } finally {
    flushing = false;
  }
  return 'queued';
}
