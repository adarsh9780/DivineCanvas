import type { CatalogChapter, BookEdition } from './bookCatalog';
import type { BookTextReader, PassageText } from './bookRepository';
import hanuman from './data/bhakti-hanuman.json';
import jagdish from './data/bhakti-jagdish.json';

import lakshmi from './data/bhakti-lakshmi-aarti.json';
import lakshmiChalisa from './data/bhakti-lakshmi-chalisa.json';
import catalog from '../assets/books/bhakti/catalog.json';

type Prayer = {edition: BookEdition & {chapters: CatalogChapter[]}; passages: PassageText[]; assetId: () => number};

export function isBhaktiBook(id: string) {
  return id.startsWith('bhakti-');
}

const content = {
  [hanuman.id]: {passages:hanuman.passages, assetId:() => require('../assets/books/bhakti/bhakti-hanuman.db')},
  [jagdish.id]: {passages:jagdish.passages, assetId:() => require('../assets/books/bhakti/bhakti-jagdish.db')},
  [lakshmiChalisa.id]: {passages:lakshmiChalisa.passages, assetId:() => require('../assets/books/bhakti/bhakti-lakshmi-chalisa.db')},
  [lakshmi.id]: {passages:lakshmi.passages, assetId:() => require('../assets/books/bhakti/bhakti-lakshmi-aarti.db')},
};

const starterOrder = [hanuman.id, lakshmiChalisa.id, jagdish.id, lakshmi.id];
export const bundledPrayers: Prayer[] = starterOrder.map(id => {
  const edition = catalog.books.find(entry => entry.id === id);
  if (!edition) throw Error(`Missing bundled prayer edition: ${id}`);
  return {edition:{...edition, languages:['sa','hi','en']}, ...content[id]};
});

export function openBundledPrayer({edition,passages}: Prayer): BookTextReader {
  const prefix = edition.chapters[0].idPrefix;
  return {
    async readAt(position) { return passages[position] ?? null; },
    async readWindow(start,end) {
      return Object.fromEntries(passages.slice(start,end+1).map((passage,i) => [start+i,passage]));
    },
    async readSaved(ids) {
      const saved: Record<string,PassageText> = {};
      for (const id of ids) {
        if (!id.startsWith(prefix+':')) continue;
        const passage = passages[Number(id.slice(prefix.length+1))-1];
        if (passage) saved[id]=passage;
      }
      return saved;
    },
    async close() {},
  };
}

export function bhaktiCategory(id: string) {
  if (id === hanuman.id || id === lakshmiChalisa.id) return 'Chalisa';
  if (id === jagdish.id || id === lakshmi.id) return 'Aarti';
}

export function bhaktiSource(id: string) {
  switch (id) {
    case 'bhakti-hanuman': return 'https://www.svbfcanada.com/SVBF/SriHanumanChalisa-Hindi.pdf';
    case 'bhakti-jagdish': return 'https://en.wikipedia.org/wiki/Om_Jai_Jagdish_Hare';
    case 'bhakti-lakshmi-chalisa': return 'https://getnitya.com/en/lakshmi/lakshmi-chalisa/';
    case 'bhakti-lakshmi-aarti': return 'https://sanskritdocuments.org/itrans/lakshmi/';
  }
}
