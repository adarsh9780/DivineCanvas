import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Book } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository, PassageText } from './bookRepository';

import { createBookReaders } from './bookReaders';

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
  const {read:readText,duringChange} = useMemo(() => createBookReaders(repository), [repository]);
  const [textWindow, setTextWindow] = useState(EMPTY_WINDOW);
  const [savedText, setSavedText] = useState<Record<string, PassageText>>({});
  const [failedBook, setFailedBook] = useState<string | null>(null);
  const {id, passages} = book;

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
    void readText(id,reader => reader.readWindow(Math.max(0,position-3), position+3))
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
  }, [ready, id, position, edition, readText]);

  useEffect(() => {
    if (!savedVisible || !edition) return;
    let canceled = false;
    const ids = [...new Set([...Object.keys(saved), ...Object.keys(notes)])].filter(passageId => passages.indexOfId(passageId) >= 0);
    void readText(id,reader => reader.readSaved(ids)).then(found => {
      if (!canceled) setSavedText(found);
    }).catch(error => {
      if (!canceled) console.warn('Could not load saved passage text', error);
    });
    return () => {canceled = true;};
  }, [id, edition, savedVisible, passages, saved, notes, readText]);

  return {readText, duringChange, clearText, textWindow, windowRows, currentText, currentPassage, savedText, bookTextError:failedBook===id};
}
