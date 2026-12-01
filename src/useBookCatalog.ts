import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { books as builtInBooks, catalogBook } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository } from './bookRepository';

export function useBookCatalog(bookRepository: BookRepository, visible: boolean) {
  const [installedEditions, setInstalledEditions] = useState(() => bookRepository.installedEditions());
  const [remoteEditions, setRemoteEditions] = useState<BookEdition[]>([]);
  const installedBooks = useMemo(() => Object.fromEntries(installedEditions.map(edition => [edition.id, edition])), [installedEditions]);
  const availableBooks = useMemo(() => Object.fromEntries(remoteEditions.map(edition => [edition.id, edition])), [remoteEditions]);
  const books = useMemo(() => {
    const result = new Map(builtInBooks.map(book => [book.id, book]));
    for (const edition of remoteEditions) {
      if (result.has(edition.id)) continue;
      const book = catalogBook(edition);
      if (book) result.set(book.id, book);
    }
    for (const edition of installedEditions) {
      const book = catalogBook(edition);
      if (book) result.set(book.id, book);
    }
    return [...result.values()];
  }, [installedEditions, remoteEditions]);
  const [checkingBooks, setCheckingBooks] = useState(false);
  const [bookCheckStatus, setBookCheckStatus] = useState<'current'|'failed'|'available'|null>(null);
  const bookCheck = useRef({pending:false, checked:0});
  const checkBookCatalog = useCallback(async (manual = false) => {
    const check = bookCheck.current;
    if (Platform.OS === 'web' || check.pending || (!manual && Date.now() - check.checked < 5 * 60_000)) return;
    check.pending = true;
    check.checked = Date.now();
    setCheckingBooks(true);
    setBookCheckStatus(null);
    try {
      const catalog = (await bookRepository.checkForEditions()).filter(edition => builtInBooks.some(book => book.id === edition.id) || !!edition.chapters);
      setRemoteEditions(catalog);
      const local = new Map(bookRepository.installedEditions().map(edition => [edition.id, edition]));
      if (manual) setBookCheckStatus(catalog.some(edition => {
        const installed = local.get(edition.id);
        return installed ? edition.version > installed.version : !builtInBooks.some(book => book.id === edition.id);
      }) ? 'available' : 'current');
    } catch { if (manual) setBookCheckStatus('failed'); }
    finally { check.pending = false; setCheckingBooks(false); }
  }, [bookRepository]);
  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;
    const timer = setTimeout(() => void checkBookCatalog(), 0);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void checkBookCatalog(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [visible, checkBookCatalog]);

  function availableEdition(bookId:string): BookEdition | undefined {
    const bundled = bookRepository.defaultEdition(bookId);
    const remote = availableBooks[bookId];
    return remote && (!bundled || remote.version > bundled.version) ? remote : bundled;
  }
  return {books, installedBooks, availableEdition, checkingBooks, bookCheckStatus, checkBookCatalog, setInstalledEditions};
}
