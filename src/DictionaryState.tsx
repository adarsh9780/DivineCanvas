import { useStoreSelector } from './useStoreSelector';
import { createContext, useContext } from 'react';
import type { DictionaryLookup } from './dictionaryLookup';

export const DictionaryContext = createContext<DictionaryLookup | null>(null);

export function useDictionary() {
  const dictionary = useContext(DictionaryContext);
  if (!dictionary) throw new Error('Missing dictionary provider');
  return dictionary;
}

export function useDictionaryState<T>(dictionary: DictionaryLookup, select: (state: ReturnType<DictionaryLookup['getSnapshot']>) => T) {
  return useStoreSelector(dictionary, select);
}
