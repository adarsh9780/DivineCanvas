import { books as builtInBooks, catalogBook } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository } from './bookRepository';
import { createFeatureStore } from './featureStore';

type CheckStatus = 'current' | 'failed' | 'available' | null;
const CHECK_INTERVAL = 5 * 60_000;

export function createBookCatalogStore(repository: BookRepository, checksSupported: boolean, now = Date.now) {
  let installed = repository.installedEditions();
  let remote: BookEdition[] = [];
  let lastCheck = -Infinity;
  let pending = false;

  function buildLibrary() {
    const titles = new Map(builtInBooks.map(book => [book.id, book]));
    for (const edition of remote) {
      if (titles.has(edition.id)) continue;
      const book = catalogBook(edition);
      if (book) titles.set(book.id, book);
    }
    for (const edition of installed) {
      const book = catalogBook(edition);
      if (book) titles.set(book.id, book);
    }
    return {
      books:[...titles.values()],
      installedBooks:Object.fromEntries(installed.map(edition => [edition.id, edition])),
    };
  }

  const state = createFeatureStore({
    library:buildLibrary(), checkingBooks:false, bookCheckStatus:null as CheckStatus,
  });

  return {
    getSnapshot:state.getSnapshot,
    subscribe:state.subscribe,
    refreshInstalled() {
      installed = repository.installedEditions();
      state.update({...state.getSnapshot(), library:buildLibrary()});
    },
    availableEdition(bookId: string) {
      const bundled = repository.defaultEdition(bookId);
      const published = remote.find(edition => edition.id === bookId);
      return published && (!bundled || published.version > bundled.version) ? published : bundled;
    },
    async checkBookCatalog(manual = false) {
      const checkedAt = now();
      if (!checksSupported || pending || (!manual && checkedAt - lastCheck < CHECK_INTERVAL)) return;
      pending = true;
      lastCheck = checkedAt;
      state.update({...state.getSnapshot(), checkingBooks:true, bookCheckStatus:null});
      let bookCheckStatus: CheckStatus = null;
      let library: ReturnType<typeof buildLibrary> | undefined;
      try {
        remote = (await repository.checkForEditions()).filter(
          edition => builtInBooks.some(book => book.id === edition.id) || !!edition.chapters,
        );
        library = buildLibrary();
        if (manual) {
          const {installedBooks} = library;
          bookCheckStatus = remote.some(edition => {
            const local = installedBooks[edition.id];
            return local ? edition.version > local.version : !builtInBooks.some(book => book.id === edition.id);
          }) ? 'available' : 'current';
        }
      } catch {
        if (manual) bookCheckStatus = 'failed';
      } finally {
        pending = false;
        state.update({library:library ?? state.getSnapshot().library, checkingBooks:false, bookCheckStatus});
      }
      return bookCheckStatus;
    },
  };
}

export type BookCatalogStore = ReturnType<typeof createBookCatalogStore>;
