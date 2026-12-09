import type { ReadingLanguage } from './book';

export const catalogURL = 'https://raw.githubusercontent.com/adarsh9780/DivineCanvas/main/docs/book-catalog.json';
const releasePrefix = 'https://github.com/adarsh9780/DivineCanvas/releases/download/';
const languages = ['en', 'hi', 'sa'] as const;
const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
export type CatalogChapter = {number:number; title:string; start:number; count:number; idPrefix:string};
export type BookEdition = {
  id:string; version:number; title:string; notes:string; languages:ReadingLanguage[];
  bytes:number; sha256:string; asset:string; release:string; chapters?:CatalogChapter[];
  cover?: {asset:string; bytes:number; sha256:string};
};

export function parseEdition(value: unknown): BookEdition | undefined {
  if (!value || typeof value !== 'object') return;
  const e = value as BookEdition;
  if (typeof e.id !== 'string' || !idPattern.test(e.id) || Object.hasOwn(Object.prototype,e.id) || !Number.isSafeInteger(e.version) || e.version < 1
    || typeof e.title !== 'string' || !e.title.trim() || e.title.length > 120
    || typeof e.notes !== 'string' || !e.notes.trim() || e.notes.length > 2000
    || !Number.isSafeInteger(e.bytes) || e.bytes < 1 || e.bytes > 500_000_000
    || typeof e.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(e.sha256)
    || typeof e.asset !== 'string' || !/^[a-zA-Z0-9_-]+\.db$/.test(e.asset)
    || typeof e.release !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(e.release)
    || !Array.isArray(e.languages) || !e.languages.length || new Set(e.languages).size !== e.languages.length
    || !e.languages.every(language => languages.includes(language))) return;
  if (e.cover !== undefined) {
    const cover = e.cover;
    if (!cover || typeof cover.asset !== 'string' || !/^[a-zA-Z0-9_-]+\.jpg$/.test(cover.asset)
      || !Number.isSafeInteger(cover.bytes) || cover.bytes < 1 || cover.bytes > 10_000_000
      || typeof cover.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(cover.sha256)) return;
  }
  if (e.chapters !== undefined) {
    if (!Array.isArray(e.chapters) || !e.chapters.length || e.chapters.length > 3000) return;
    const numbers = new Set<number>();
    const prefixes = new Set<string>();
    let position = 0;
    for (const c of e.chapters) {
      if (!c || !Number.isSafeInteger(c.number) || c.number < 1 || numbers.has(c.number)
        || typeof c.title !== 'string' || !c.title.trim() || c.title.length > 150
        || c.start !== position || !Number.isSafeInteger(c.count) || c.count < 1
        || typeof c.idPrefix !== 'string' || !c.idPrefix.startsWith(e.id + ':')
        || !/^[a-z0-9:-]{1,125}$/.test(c.idPrefix) || prefixes.has(c.idPrefix)) return;
      position += c.count;
      if (position > 200_000) return;
      numbers.add(c.number);
      prefixes.add(c.idPrefix);
    }
  }
  return e;
}

export function parseCatalog(data: unknown): BookEdition[] {
  const body = data as {schema?:unknown; books?:unknown} | null;
  if (!body || body.schema !== 1 || !Array.isArray(body.books) || body.books.length > 100) throw Error('Unsupported book catalog.');
  const books = body.books.map(parseEdition);
  if (books.some(book => !book) || new Set(books.map(book => book?.id)).size !== books.length) throw Error('Invalid book catalog.');
  return books as BookEdition[];
}

export const editionURL = (edition: BookEdition) => releasePrefix + edition.release + '/' + edition.asset;

export const editionCoverURL = (edition: BookEdition) =>
  edition.cover ? releasePrefix + edition.release + '/' + edition.cover.asset : undefined;
