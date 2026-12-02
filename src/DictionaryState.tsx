import { createContext, useContext, useSyncExternalStore } from 'react';
import type { DictionaryLookup } from './dictionaryLookup';

export const DictionaryContext = createContext<DictionaryLookup | null>(null);

export function useDictionary() {
  const dictionary = useContext(DictionaryContext);
  if (!dictionary) throw new Error('Missing dictionary provider');
  return dictionary;
}

export function useDictionaryState<T>(dictionary: DictionaryLookup, select: (state: ReturnType<DictionaryLookup['getSnapshot']>) => T) {
  const getSnapshot = () => select(dictionary.getSnapshot());
  return useSyncExternalStore(dictionary.subscribe, getSnapshot, getSnapshot);
}
