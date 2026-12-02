import { createContext, useContext, useSyncExternalStore } from 'react';
import type { BooksScreenProps } from './BooksScreen';
import type { BookInformationState } from './BookInformation';
import type { createBookTransfers } from './bookTransfers';
import type { PassageNavigationItem } from './PassageNavigationList';

export type BookLibraryActions = Pick<BooksScreenProps,
  'localChapter' | 'lastByBook' | 'isBundledEdition' | 'openBook' | 'openBookInfo' | 'showBookUpdate' | 'installBook'> & {
  activate(): void;
  syncPrompt: {dismiss(): void; signIn(): void} | null;
};

export const BookLibraryContext = createContext<BookLibraryActions | null>(null);
export const BookTransfersContext = createContext<ReturnType<typeof createBookTransfers> | null>(null);
export const BookInformationContext = createContext<(Omit<BookInformationState, 'busy'> & {clear(): void}) | null>(null);

type PassageNavigation = {items: PassageNavigationItem[]; onSelect(position: number): void};
export const ChapterNavigationContext = createContext<PassageNavigation | null>(null);
export const SavedPassagesContext = createContext<{
  items(): PassageNavigationItem[]; onSelect(position: number): void; activate(): void;
} | null>(null);
export const NoteEditorContext = createContext<{
  id: string; initial: string; save(note: string): Promise<boolean>; close(): void;
} | null>(null);

export function useBookTransfers() {
  const transfers = useContext(BookTransfersContext);
  if (!transfers) throw new Error('Missing book transfers provider');
  const download = useSyncExternalStore(transfers.subscribe, transfers.getSnapshot, transfers.getSnapshot);
  return {download, cancel:transfers.cancel};
}
