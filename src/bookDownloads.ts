import { bundledPrayers, openBundledPrayer } from './bhaktiContent';
import type { BookRepository } from './bookRepository';
import { sqliteBookText } from './sqliteBookText';
import { editionURL, parseCatalog, parseEdition, catalogURL, type BookEdition } from './bookCatalog';
import { hindiBookPreview } from './hindiBookPreview';
import { transferFraction } from './downloadProgress';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import type { Book } from './book';
import initialCatalog from './data/book-catalog-v1.json';

const initial = Object.fromEntries(parseCatalog(initialCatalog).map(edition => [edition.id, edition]));
const prayers = new Map(bundledPrayers.map(prayer => [prayer.edition.id, prayer]));
const folder = () => new Directory(Paths.document, 'downloaded-books-v1');
const editionsFolder = () => new Directory(folder(), 'editions');
const bookFolder = (id:string) => new Directory(editionsFolder(), id);

export async function fetchBookCatalog(): Promise<BookEdition[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(catalogURL, {signal:controller.signal, headers:{'Cache-Control':'no-cache'}});
    if (!response.ok) throw Error('Could not check for book updates.');
    return parseCatalog(await response.json());
  } finally { clearTimeout(timer); }
}

function bundledEdition(id:string) {
  const base = initial[id];
  const preview = hindiBookPreview[id];
  if (!preview || !base) return;
  return {...base, bytes:preview.bytes, sha256:preview.sha256,
    notes:'Hindi translation preview.', languages:['en','hi','sa'] as const};
}

export function defaultBookEdition(id:string): BookEdition | undefined {
  const prayer = prayers.get(id);
  if (prayer) return prayer.edition;
  const bundled = bundledEdition(id);
  return bundled ? {...bundled, languages:[...bundled.languages]} : initial[id];
}

export const isBundledBookEdition = (edition:BookEdition) =>
  hindiBookPreview[edition.id]?.sha256 === edition.sha256 || prayers.get(edition.id)?.edition.sha256 === edition.sha256;

type Installed = {edition:BookEdition; file:File; versionFolder?:Directory};

function versionFolders(id:string): Directory[] {
  const directory = bookFolder(id);
  return directory.exists ? directory.list().filter((item): item is Directory =>
    item instanceof Directory && /^v[1-9][0-9]*-[a-f0-9]{12}$/.test(item.name)) : [];
}

function readInstalled(directory:Directory, id:string): Installed | undefined {
  try {
    const edition = parseEdition(JSON.parse(new File(directory,'edition.json').textSync()));
    const file = new File(directory,'book.db');
    if (edition?.id === id && directory.name === versionName(edition) && file.size === edition.bytes)
      return {edition,file,versionFolder:directory};
  } catch { /* Ignore incomplete or invalid local metadata. */ }
}

const versionName = (edition:BookEdition) => `v${edition.version}-${edition.sha256.slice(0,12)}`;

function installedBook(id:string): Installed | undefined {
  if (Platform.OS === 'web') return;
  const versions = versionFolders(id).map(directory => readInstalled(directory, id))
    .filter((item): item is Installed => !!item).sort((a,b) => b.edition.version - a.edition.version);
  if (versions.length) return versions[0];
  const bundled = bundledEdition(id);
  if (bundled) {
    const file = new File(folder(),hindiBookPreview[id]!.name);
    if (file.size === bundled.bytes) return {edition:{...bundled, languages:[...bundled.languages]},file};
  }
  const edition = initial[id];
  if (edition) {
    const file = new File(folder(),edition.asset);
    if (file.size === edition.bytes) return {edition,file};
  }
}

export function installedBookEditions(): BookEdition[] {
  if (Platform.OS === 'web') return bundledPrayers.map(prayer => prayer.edition);
  const root = editionsFolder();
  const ids = new Set([...Object.keys(initial), ...prayers.keys()]);
  if (root.exists) for (const entry of root.list()) {
    if (entry instanceof Directory && /^[a-z0-9][a-z0-9-]{0,63}$/.test(entry.name)) ids.add(entry.name);
  }
  return [...ids].flatMap(id => { const current = installedBook(id); const bundled = prayers.get(id); return current ? [current.edition] : bundled ? [bundled.edition] : []; });
}

function cleanup(target: File | Directory | undefined) {
  try { if (target?.exists) target.delete(); } catch (error) { console.warn('Could not clean up book storage', error); }
}

function checkCancellation(signal:AbortSignal) {
  if (signal.aborted) throw Error('Book download canceled.');
}

async function validateBook(staging:Directory, book:Book, edition:BookEdition, signal:AbortSignal) {
  const database = await SQLite.openDatabaseAsync('book.db', {useNewConnection:true}, staging.uri);
  try {
    const empty = edition.languages.map(lang => `COALESCE(length(trim(${lang})), 0) = 0`).join(' OR ');
    const result = await database.getFirstAsync<{count:number; missing:number}>(
      `SELECT count(*) AS count, count(CASE WHEN ${empty} THEN 1 END) AS missing FROM passages`,
    );
    const expected = book.passages;
    if (result?.count !== expected.length || result.missing) throw Error('The book has an incompatible passage count or missing text.');
    const pageSize = 1000;
    for (let position = 0; position < expected.length; position += pageSize) {
      checkCancellation(signal);
      const rows = await database.getAllAsync<{position:number; id:string}>(
        'SELECT position, id FROM passages WHERE position >= ? AND position < ? ORDER BY position',
        position, position + pageSize,
      );
      if (rows.length !== Math.min(pageSize, expected.length - position) ||
        rows.some((row, i) => row.position !== position + i || expected.at(row.position)?.id !== row.id))
        throw Error('The book has incompatible passage IDs.');
    }
  } finally { await database.closeAsync(); }
}

export async function downloadBook(book:Book, edition:BookEdition, onProgress:(value:number)=>void, signal:AbortSignal):Promise<void> {
  if (Platform.OS === 'web') throw Error('Book downloads are only available in the mobile app.');
  const previous = installedBook(book.id);
  const existingChapters = previous?.edition.chapters ?? prayers.get(book.id)?.edition.chapters;
  if (existingChapters && !initial[book.id]) {
    const old = existingChapters;
    if (old.length !== edition.chapters?.length || old.some((c, i) => {
      const next = edition.chapters?.[i];
      return !next || c.number !== next.number || c.idPrefix !== next.idPrefix || c.start !== next.start || c.count !== next.count;
    })) throw Error('This update changes existing passage IDs.');
  }
  const parent = bookFolder(book.id);
  parent.create({idempotent:true,intermediates:true});
  const stagingName = 'incoming';
  const staging = new Directory(parent,stagingName);
  const target = new Directory(parent,versionName(edition));
  cleanup(staging);
  staging.create();
  const file = new File(staging,'book.db');
  try {
    const preview = hindiBookPreview[book.id];
    if (preview?.sha256 === edition.sha256) {
      await SQLite.importDatabaseFromAssetAsync(file.name, {assetId:preview.assetId}, staging.uri);
    } else {
      const task = File.createDownloadTask(editionURL(edition),file,{signal,onProgress:({bytesWritten,totalBytes}) =>
        onProgress(transferFraction(bytesWritten,totalBytes,edition.bytes))});
      if (!await task.downloadAsync()) throw Error('Could not download this book.');
    }
    checkCancellation(signal);
    if (file.size !== edition.bytes || await file.digest('SHA-256') !== edition.sha256) throw Error('The book download could not be verified.');
    await validateBook(staging,book,edition,signal);
    await new File(staging,'edition.json').write(JSON.stringify(edition));
    checkCancellation(signal);
    if (target.exists && !readInstalled(target,book.id)) target.delete();
    if (!target.exists) await staging.move(target);
    if (previous && previous.versionFolder?.uri !== target.uri) cleanup(previous.versionFolder ?? previous.file);
    onProgress(1);
  } finally {
    // The destination is committed only after the awaited move. Cleanup must never mask the original error.
    cleanup(new Directory(parent,stagingName));
  }
}

export async function openBookDatabase(id:string):Promise<SQLite.SQLiteDatabase> {
  const local = installedBook(id);
  if (!local) throw Error('Download this book to read it offline.');
  return SQLite.openDatabaseAsync(local.file.name, {useNewConnection:true}, local.file.parentDirectory.uri);
}

export function removeBookFile(id:string):void {
  for (const directory of versionFolders(id)) directory.delete();
  const names = [initial[id]?.asset, hindiBookPreview[id]?.name];
  for (const name of names) if (name) {
    const file = new File(folder(),name);
    if (file.exists) file.delete();
  }
}

export const offlineBookRepository: BookRepository = {
  checkForEditions: fetchBookCatalog,
  installedEditions: installedBookEditions,
  defaultEdition: defaultBookEdition,
  isBundledEdition: isBundledBookEdition,
  install: downloadBook,
  async open(id) {
    const prayer = prayers.get(id);
    if (prayer && Platform.OS === 'web') return openBundledPrayer(prayer);
    if (prayer && !installedBook(id)) {
      const directory = new Directory(Paths.cache,'bhakti-bundled');
      directory.create({idempotent:true,intermediates:true});
      const name = `${versionName(prayer.edition)}-${prayer.edition.asset}`;
      await SQLite.importDatabaseFromAssetAsync(name,{assetId:prayer.assetId()},directory.uri);
      return sqliteBookText(await SQLite.openDatabaseAsync(name,{useNewConnection:true},directory.uri));
    }
    return sqliteBookText(await openBookDatabase(id));
  },
  remove: removeBookFile,
};
