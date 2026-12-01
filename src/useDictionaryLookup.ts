import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { DictionaryMeaning } from './dictionaryTerms';
import type { DictionaryRepository, OfflineDictionary } from './dictionaryRepository';

export function useDictionaryLookup(dictionaryRepository: DictionaryRepository, appLanguage: string, openSheet: () => void) {
  const englishDictionary = dictionaryRepository.forPair('en', 'en');
  const dictionaryRequest = useRef(0);
  const [dictionaryWord, setDictionaryWord] = useState<string | null>(null);
  const [dictionaryLanguage, setDictionaryLanguage] = useState<'en' | 'hi' | 'sa'>('en');
  const [dictionaryStatus, setDictionaryStatus] = useState<'prompt' | 'loading' | 'results' | 'error' | 'unsupported'>('prompt');
  const [dictionaryError, setDictionaryError] = useState('');
  const [meanings, setMeanings] = useState<DictionaryMeaning[]>([]);
  const [dictionaryInstalled, setDictionaryInstalled] = useState(() => !!englishDictionary?.available());
  const [dictionaryDownload, setDictionaryDownload] = useState<number | null>(null);

  async function install(dictionary: OfflineDictionary) {
    setDictionaryDownload(0);
    try {
      await dictionary.install(setDictionaryDownload);
      setDictionaryInstalled(true);
    } finally { setDictionaryDownload(null); }
  }

  function clearDictionary() { dictionaryRequest.current++; setDictionaryWord(null); }
  async function showWord(word: string, lang: 'en' | 'hi' | 'sa', download = false) {
    if (dictionaryWord === null) openSheet();
    const request = ++dictionaryRequest.current;
    setDictionaryWord(word); setDictionaryLanguage(lang);
    const dictionary = dictionaryRepository.forPair(lang, 'en');
    if (!dictionary || Platform.OS === 'web') { setDictionaryStatus('unsupported'); return; }
    if (!download && !dictionary.available()) { setDictionaryStatus('prompt'); return; }
    setDictionaryStatus('loading');
    try {
      if (download) {
        await install(dictionary);
      }
      // Let the loading indicator render before processing the downloaded archive.
      await new Promise<void>(resolve => setTimeout(resolve, 50));
      const result = await dictionary.lookup(word);
      if (request === dictionaryRequest.current) { setMeanings(result); setDictionaryStatus('results'); }
    } catch {
      if (request === dictionaryRequest.current) {
        setDictionaryError(download ? (appLanguage === 'hi' ? 'डाउनलोड नहीं हो सका। इंटरनेट जाँचकर फिर प्रयास करें।' : 'Download failed. Check your connection and try again.') : (appLanguage === 'hi' ? 'शब्दकोश नहीं खुल सका। कृपया फिर प्रयास करें।' : 'Could not open the dictionary. Please try again.'));
        setDictionaryStatus('error');
      }
    }
  }

  return {dictionaryWord, dictionaryLanguage, dictionaryStatus, dictionaryError, meanings,
    dictionaryInstalled, dictionaryDownload, clearDictionary, showWord,
    installEnglishDictionary: () => englishDictionary ? install(englishDictionary) : Promise.resolve(),
    removeEnglishDictionary: async () => { await englishDictionary?.remove(); setDictionaryInstalled(false); },
  };
}
