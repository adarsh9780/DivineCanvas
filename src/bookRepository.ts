import type { Book, Passage, ReadingLanguage } from './book';
import type { BookEdition } from './bookCatalog';

export type PassageText = Pick<Passage, 'en' | 'hi' | 'sa'>;

export type PassageMatch = {id:string; language:ReadingLanguage; excerpt:string};

export interface BookTextReader {
  search?(query: string): Promise<PassageMatch[]>;
  readAt(position: number): Promise<PassageText | null>;
  readWindow(start: number, end: number): Promise<Record<number, PassageText>>;
  readSaved(ids: readonly string[]): Promise<Record<string, PassageText>>;
  close(): Promise<void>;
}

export interface BookRepository {
  checkForEditions(): Promise<BookEdition[]>;
  installedEditions(): BookEdition[];
  installedCover?(edition: BookEdition): string | undefined;
  defaultEdition(id: string): BookEdition | undefined;
  isBundledEdition(edition: BookEdition): boolean;
  install(book: Book, edition: BookEdition, progress: (fraction: number) => void, signal: AbortSignal): Promise<void>;
  open(id: string): Promise<BookTextReader>;
  remove(id: string): void;
}
