import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { GITA_BOOK_ID } from './book';
import { createReadingSession, type ReadingSession } from './readingSession';

const BooksSessionContext = createContext<ReadingSession | null>(null);

export function BooksSessionProvider({children}:PropsWithChildren) {
  const [session] = useState(() => createReadingSession(GITA_BOOK_ID));
  return <BooksSessionContext.Provider value={session}>{children}</BooksSessionContext.Provider>;
}

export function useBooksSession() {
  const session = useContext(BooksSessionContext);
  if (!session) throw new Error('Missing Books session');
  return session;
}
