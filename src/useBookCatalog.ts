import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { createBookCatalogStore, type BookCatalogStore } from './bookCatalogStore';
import type { BookRepository } from './bookRepository';

export const BookCatalogContext = createContext<BookCatalogStore | null>(null);

export function useBookCatalog(repository: BookRepository, visible: boolean) {
  const catalog = useMemo(() => createBookCatalogStore(repository, Platform.OS !== 'web'), [repository]);
  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;
    const timer = setTimeout(() => void catalog.checkBookCatalog(), 0);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void catalog.checkBookCatalog();
    });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [visible, catalog]);
  return catalog;
}

export function useBookCatalogStore() {
  const catalog = useContext(BookCatalogContext);
  if (!catalog) throw new Error('Missing book catalog provider');
  return catalog;
}

export function useBookCatalogState<T>(catalog: BookCatalogStore, select: (state: ReturnType<BookCatalogStore['getSnapshot']>) => T) {
  const getSnapshot = () => select(catalog.getSnapshot());
  return useSyncExternalStore(catalog.subscribe, getSnapshot, getSnapshot);
}

export function useBookLibraryCatalog() {
  const catalog = useBookCatalogStore();
  const {library, checkingBooks, bookCheckStatus} = useBookCatalogState(catalog, state => state);
  return {...library, checkingBooks, bookCheckStatus, availableEdition:catalog.availableEdition, checkBookCatalog:catalog.checkBookCatalog};
}
