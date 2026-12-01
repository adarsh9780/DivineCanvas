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
    rejected INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_retry_at INTEGER NOT NULL DEFAULT 0
  );
`;

export async function migrateTranslationReportQueue(database: SQLiteDatabase) {
  const columns = await database.getAllAsync<{name: string}>('PRAGMA table_info(translation_report_queue)');
  const names = new Set(columns.map(column => column.name));
  if (!names.has('attempts')) await database.execAsync('ALTER TABLE translation_report_queue ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0');
  if (!names.has('next_retry_at')) await database.execAsync('ALTER TABLE translation_report_queue ADD COLUMN next_retry_at INTEGER NOT NULL DEFAULT 0');
}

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
async function deferRetry(database: SQLiteDatabase, id: string, attempts: number, retryAfter?: string | null) {
  const now = Date.now();
  const exponential = Math.min(MAX_BACKOFF_MS, 30_000 * 2 ** Math.min(attempts, 5));
  const requested = retryAfter && /^\d+$/.test(retryAfter)
    ? Number(retryAfter) * 1000
    : retryAfter ? Date.parse(retryAfter) - now : 0;
  const serverDelay = Number.isFinite(requested) ? Math.max(0, requested) : 0;
  await database.runAsync(
    'UPDATE translation_report_queue SET attempts = ?, next_retry_at = ? WHERE id = ?',
    Math.min(attempts + 1, 5), now + Math.max(exponential, serverDelay), id,
  );
}

type PendingReport = {id: string; payload: string; attempts: number};
export async function flushTranslationReports(database: SQLiteDatabase, reportId?: string): Promise<'sent' | 'queued' | 'rejected'> {
  if (!translationReportsURL || flushing) return 'queued';
  flushing = true;
  try {
    const delay = await database.getFirstAsync<{until:number | null}>(
      'SELECT MAX(next_retry_at) AS until FROM translation_report_queue WHERE rejected = 0',
    );
    if (delay?.until && Date.now() < delay.until) return 'queued';
    const batch = reportId
      ? await database.getAllAsync<PendingReport>(
        'SELECT id, payload, attempts FROM translation_report_queue WHERE id = ? AND rejected = 0', reportId,
      )
      : await database.getAllAsync<PendingReport>(
        'SELECT id, payload, attempts FROM translation_report_queue WHERE rejected = 0 ORDER BY rowid LIMIT 10',
      );
    for (const { id, payload, attempts } of batch) {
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
          await database.runAsync('DELETE FROM translation_report_queue WHERE id = ?', id);
          if (reportId) return 'sent';
        } else if ([400, 413, 422].includes(response.status) || response.status === 409) {
          await database.runAsync('UPDATE translation_report_queue SET rejected = 1 WHERE id = ?', id);
          if (reportId) return 'rejected';
        } else {
          await deferRetry(database, id, attempts, response.headers.get('Retry-After'));
          break;
        }
      } catch {
        await deferRetry(database, id, attempts);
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
