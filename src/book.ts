import type { ImageSourcePropType } from 'react-native';
import { arrayPassageSource, chapterPassageSource, type PassageSource } from './passageSource';
// Preview dataset: Hansi Gita Bhawan Trust, https://gitabhawan.org.in/gita/research
import book from './data/gita-manifest.json';
import { hindiBookPreview } from './hindiBookPreview';
import { bundledPrayers, isBhaktiBook } from './bhaktiContent';
import itihasaManifest from './data/itihasa-manifest.json';
export type ReadingLanguage = 'en' | 'hi' | 'sa';
export type Passage = { id: string; chapter: number; chapterTitle: string; label: string; en: string; hi: string; sa: string };
export type Chapter = {number: number; title: string; detail?:string};
export type Book = { id: string; title: string; shortTitle: string; cover: ImageSourcePropType | undefined; languages: readonly ReadingLanguage[]; progressUnit:'verse'|'passage'; passages: PassageSource; chapters: Chapter[] };
const titles = new Map(book.chapters.map(chapter => [chapter.n, chapter.english]));
export const passages: Passage[] = book.verses.map(p => ({
  id: `gita-hansi:${p.chapter}:${p.verse}`,
  chapter: p.chapter,
  chapterTitle: titles.get(p.chapter) ?? `Chapter ${p.chapter}`,
  label: `TEXT ${p.verse}`,
  en: '',
  hi: '',
  sa: '',
}));
export const chapters = book.chapters.map(c => ({number: c.n, title: c.english}));

/** Old grouped verses resume at their first verse; original records remain stored. */
export function migrateLegacyPassageId(id: string): string | undefined {
  const match = /^gita-1972:(\d+):texts?-(\d+)(?:-\d+)?$/.exec(id);
  if (!match) return undefined;
  const chapter = Number(match[1]);
  const oldVerse = Number(match[2]);
  const verse = chapter === 1 && oldVerse >= 37 ? oldVerse + 1
    : chapter === 13 && oldVerse >= 3 ? oldVerse - 1 : oldVerse;
  const candidate = `gita-hansi:${chapter}:${verse}`;
  return passages.some(p => p.id === candidate) ? candidate : undefined;
}

export const GITA_BOOK_ID = 'gita-hansi';
type ItihasaChapter = {number:number; title:string; detail:string; idPrefix:string; start:number; count:number};
function itihasaBook(name: 'ramayana'|'mahabharata', title:string, cover:ImageSourcePropType, manifest:{chapters:ItihasaChapter[]}): Book {
  const id = `itihasa-${name}`;
  return {
    id, title, shortTitle:title, cover, languages:hindiBookPreview[id] ? ['en','hi','sa'] : ['en','sa'], progressUnit:'passage', chapters:manifest.chapters,
    passages:chapterPassageSource(manifest.chapters),
  };
}
const prayerCovers: Record<string, ImageSourcePropType> = {
  'bhakti-hanuman': require('../assets/books/bhakti/hanuman-cover.jpg'),
  'bhakti-lakshmi-chalisa': require('../assets/books/bhakti/lakshmi-chalisa-cover.jpg'),
  'bhakti-jagdish': require('../assets/books/bhakti/jagdish-cover.jpg'),
  'bhakti-lakshmi-aarti': require('../assets/books/bhakti/lakshmi-aarti-cover.jpg'),
};

export const books: Book[] = [
  {id:GITA_BOOK_ID, title:'Bhagavad Gita', shortTitle:'Gita', cover:require('../assets/books/gita/background-05.jpg'), languages:['en','hi','sa'], progressUnit:'verse', passages:arrayPassageSource(passages), chapters},
  itihasaBook('ramayana', 'Ramayana', require('../assets/books/ramayana/cover.jpg'), itihasaManifest.ramayana),
  itihasaBook('mahabharata', 'Mahabharata', require('../assets/books/mahabharata/cover.jpg'), itihasaManifest.mahabharata),
  ...bundledPrayers.map(({edition}):Book => ({id:edition.id,title:edition.title,shortTitle:edition.title,cover:prayerCovers[edition.id],languages:edition.languages,progressUnit:'verse',chapters:edition.chapters,passages:chapterPassageSource(edition.chapters)})),
];

export function catalogBook(edition: import('./bookCatalog').BookEdition): Book | undefined {
  const existing = books.find(book => book.id === edition.id);
  if (existing) {
    return {
      id:existing.id, title:existing.title, shortTitle:existing.shortTitle, cover:existing.cover,
      languages:edition.languages, progressUnit:existing.progressUnit, chapters:existing.chapters,
      passages:existing.passages,
    };
  }
  if (!edition.chapters) return;
  const {id, title, languages, chapters} = edition;
  return {
    id, title, shortTitle:title, cover:undefined, languages, progressUnit:isBhaktiBook(id) ? 'verse' : 'passage', chapters,
    passages:chapterPassageSource(chapters),
  };
}
