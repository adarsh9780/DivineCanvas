import type { SQLiteDatabase } from 'expo-sqlite';
import { groupDefinitions } from './dictionaryTerms';

export type DictionaryIdentity = {
  id: string;
  sourceLanguage: string;
  targetLanguage: string;
};

export type DictionaryLookupTerms = (input: string) => Iterable<string>;

export async function verifyDictionaryIndex(database: SQLiteDatabase, identity: DictionaryIdentity) {
  const version = await database.getFirstAsync<{user_version: number}>('PRAGMA user_version');
  const metadata = await database.getAllAsync<{id: string; source_language: string; target_language: string}>(
    'SELECT id, source_language, target_language FROM dictionary_metadata LIMIT 2',
  );
  const [entry] = metadata;
  if (version?.user_version !== 1 || metadata.length !== 1 ||
      entry.id !== identity.id || entry.source_language !== identity.sourceLanguage ||
      entry.target_language !== identity.targetLanguage) {
    throw new Error('The dictionary format or language pair does not match.');
  }
  const index = await database.getFirstAsync<{name: string}>(
    "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'definitions' AND name = 'definitions_term_ordinal'",
  );
  if (!index) throw new Error('The dictionary lookup index is missing.');
}

export async function lookupDictionaryIndex(database: SQLiteDatabase, input: string, lookupTerms: DictionaryLookupTerms) {
  const terms = [...new Set(lookupTerms(input))].filter(Boolean).slice(0, 32);
  if (!terms.length) return [];
  const parameters = terms.map(() => '?').join(', ');
  const rows = await database.getAllAsync<{part: string; definition: string}>(
    `SELECT part, definition FROM definitions WHERE term IN (${parameters}) ORDER BY ordinal`,
    ...terms,
  );
  return groupDefinitions(rows);
}
