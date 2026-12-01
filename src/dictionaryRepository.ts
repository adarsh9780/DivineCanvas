import type { ReadingLanguage } from './book';
import type { DictionaryMeaning } from './dictionaryTerms';

export interface OfflineDictionary {
  readonly downloadBytes: number;
  available(): boolean;
  canUpgrade(): boolean;
  installedBytes(): number;
  install(progress?: (fraction: number) => void): Promise<void>;
  remove(): Promise<void>;
  lookup(term: string): Promise<DictionaryMeaning[]>;
}

export interface DictionaryRepository {
  forPair(source: ReadingLanguage, target: ReadingLanguage): OfflineDictionary | undefined;
}
