import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Book } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository, BookTextReader, PassageText } from './bookRepository';

type Options = {
  repository: BookRepository;
  book: Book;
  position: number;
  edition?: BookEdition;
  ready: boolean;
  savedVisible: boolean;
  saved: Record<string, string>;
  notes: Record<string, string>;
};

const EMPTY_WINDOW: {bookId:string; rows:Record<number, PassageText>} = {bookId:'',rows:{}};

export function useBookText({repository, book, position, edition, ready, savedVisible, saved, notes}: Options) {
  const readers = useRef(new Map<string, Promise<BookTextReader>>());
  const [textWindow, setTextWindow] = useState(EMPTY_WINDOW);
  const [savedText, setSavedText] = useState<Record<string, PassageText>>({});
  const [failedBook, setFailedBook] = useState<string | null>(null);
  const {id, passages} = book;

  const openText = useCallback((bookId: string) => {
    const existing = readers.current.get(bookId);
    if (existing) return existing;
    const pending = repository.open(bookId).catch(error => {
      if (readers.current.get(bookId) === pending) readers.current.delete(bookId);
      throw error;
    });
    readers.current.set(bookId, pending);
    return pending;
  }, [repository]);

  const closeText = useCallback(async (bookId: string) => {
    const pending = readers.current.get(bookId);
    readers.current.delete(bookId);
    if (pending) await (await pending).close();
  }, []);

  const clearText = useCallback((bookId: string) => {
    setTextWindow(current => current.bookId === bookId ? EMPTY_WINDOW : current);
  }, []);

  const windowRows = textWindow.bookId === id ? textWindow.rows : EMPTY_WINDOW.rows;
  const currentText = windowRows[position];
  const currentPassage = useMemo(() => {
    const passage = passages.at(position) ?? passages.at(0)!;
    return currentText ? {...passage, ...currentText} : passage;
  }, [passages, position, currentText]);

  useEffect(() => {
    if (!ready || !edition) return;
    let canceled = false;
    void openText(id).then(reader => reader.readWindow(Math.max(0,position-3), position+3))
      .then(rows => {
        if (canceled) return;
        setFailedBook(null);
        setTextWindow({bookId:id,rows});
      }).catch(error => {
        if (canceled) return;
        console.warn('Could not load book text', error);
        setFailedBook(id);
      });
    return () => {canceled = true;};
  }, [ready, id, position, edition, openText]);

  useEffect(() => {
    if (!savedVisible || !edition) return;
    let canceled = false;
    const ids = [...new Set([...Object.keys(saved), ...Object.keys(notes)])].filter(passageId => passages.indexOfId(passageId) >= 0);
    void openText(id).then(reader => reader.readSaved(ids)).then(found => {
      if (!canceled) setSavedText(found);
    }).catch(error => {
      if (!canceled) console.warn('Could not load saved passage text', error);
    });
    return () => {canceled = true;};
  }, [id, edition, savedVisible, passages, saved, notes, openText]);

  return {openText, closeText, clearText, textWindow, windowRows, currentText, currentPassage, savedText, bookTextError:failedBook===id};
}
