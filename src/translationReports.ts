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
const configuredFunction = process.env.EXPO_PUBLIC_REPORT_FUNCTION_URL;
const reportFunctionURL = configuredFunction?.startsWith('https://') ? configuredFunction : null;
const legacyReportsURL = origin?.startsWith('https://') && project && databaseId && reportsTableId
  ? `${origin.replace(/\/$/, '')}/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(reportsTableId)}/rows`
  : null;

const translationReportsURL = reportFunctionURL ?? legacyReportsURL;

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

const MAX_BACKOFF_MS = 15 * 60_000;
let flushing = false;
let failureCount = 0;
let retryAt = 0;

function deferRetry(retryAfter?: string | null) {
  const now = Date.now();
  const exponential = Math.min(MAX_BACKOFF_MS, 30_000 * 2 ** failureCount);
  failureCount = Math.min(failureCount + 1, 5);
  const requested = retryAfter && /^\d+$/.test(retryAfter)
    ? Number(retryAfter) * 1000
    : retryAfter ? Date.parse(retryAfter) - now : 0;
  const serverDelay = Number.isFinite(requested) ? Math.max(0, requested) : 0;
  retryAt = Math.max(retryAt, now + Math.max(exponential, serverDelay));
}
export async function flushTranslationReports(database: SQLiteDatabase, reportId?: string): Promise<'sent' | 'queued' | 'rejected'> {
  if (!translationReportsURL || flushing || Date.now() < retryAt) return 'queued';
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
          headers: reportFunctionURL || !project
            ? { 'Content-Type': 'application/json' }
            : { 'Content-Type': 'application/json', 'X-Appwrite-Project': project },
          body: JSON.stringify({ rowId: id, data: JSON.parse(payload), ...(reportFunctionURL ? {} : { permissions: [] }) }),
          signal: controller.signal,
        });
        const error = !response.ok ? await response.json().catch(() => null) : null;
        if (response.ok || error?.type === 'row_already_exists' || error?.type === 'document_already_exists') {
          failureCount = 0;
          retryAt = 0;
          await database.runAsync('DELETE FROM translation_report_queue WHERE id = ?', id);
          if (reportId) return 'sent';
        } else if ([400, 413, 422].includes(response.status) || response.status === 409) {
          await database.runAsync('UPDATE translation_report_queue SET rejected = 1 WHERE id = ?', id);
          if (reportId) return 'rejected';
        } else {
          deferRetry(response.headers.get('Retry-After'));
          break;
        }
      } catch {
        deferRetry();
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
