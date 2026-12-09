import { books as builtInBooks, catalogBook } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository } from './bookRepository';
import { createFeatureStore } from './featureStore';

const CHECK_INTERVAL = 5 * 60_000;

export function createBookCatalogStore(repository: BookRepository, checksSupported: boolean, now = Date.now) {
  let installed = repository.installedEditions();
  let remote: BookEdition[] = [];
  let lastCheck = -Infinity;
  let pending = false;

  function availableEdition(bookId: string) {
    const baseline = repository.defaultEdition(bookId);
    const published = remote.find(edition => edition.id === bookId);
    return published && (!baseline || published.version > baseline.version) ? published : baseline;
  }

  function buildLibrary() {
    const titles = new Map(builtInBooks.map(book => [book.id, book]));
    for (const edition of remote) {
      if (titles.has(edition.id)) continue;
      const book = catalogBook(edition);
      if (book) titles.set(book.id, book);
    }
    for (const edition of installed) {
      const book = catalogBook(edition);
      if (book) {
        const cover = repository.installedCover?.(edition);
        titles.set(book.id, cover ? {...book,cover:{uri:cover}} : book);
      }
    }
    const books = [...titles.values()];
    const installedBooks = Object.fromEntries(installed.map(edition => [edition.id, edition]));
    const updates = books.flatMap(book => {
      const edition = availableEdition(book.id);
      if (!edition) return [];
      const local = installedBooks[book.id];
      const baseline = local ?? repository.defaultEdition(book.id);
      const newer = !baseline || edition.version > baseline.version;
      const replacesBundled = local && edition.version === local.version && edition.sha256 !== local.sha256
        && repository.isBundledEdition(edition);
      return newer || replacesBundled ? [{book,edition}] : [];
    });
    return {books, installedBooks, updates};
  }

  const state = createFeatureStore({
    library:buildLibrary(), checkingBooks:false,
  });

  return {
    getSnapshot:state.getSnapshot,
    subscribe:state.subscribe,
    refreshInstalled() {
      installed = repository.installedEditions();
      state.update({...state.getSnapshot(), library:buildLibrary()});
    },
    availableEdition,
    async checkBookCatalog(manual = false) {
      const checkedAt = now();
      if (!checksSupported || pending || (!manual && checkedAt - lastCheck < CHECK_INTERVAL)) return;
      pending = true;
      lastCheck = checkedAt;
      state.update({...state.getSnapshot(), checkingBooks:true});
      try {
        remote = (await repository.checkForEditions()).filter(
          edition => builtInBooks.some(book => book.id === edition.id) || !!edition.chapters,
        );
        const library = buildLibrary();
        state.update({library, checkingBooks:false});
        return library.updates;
      } catch {
        state.update({...state.getSnapshot(), checkingBooks:false});
        return 'failed' as const;
      } finally {
        pending = false;
      }
    },
  };
}

export type BookCatalogStore = ReturnType<typeof createBookCatalogStore>;
