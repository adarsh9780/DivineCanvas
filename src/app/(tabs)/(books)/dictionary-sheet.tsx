import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useAppLanguage } from '../../../AppLanguage';
import { useDictionary, useDictionaryState } from '../../../DictionaryState';
import { palettes } from '../../../readingAppearance';
import { DictionaryResult } from '../../../DictionaryResult';
import { useTabState } from '../../../TabState';

export default function DictionarySheet() {
  const router = useRouter();
  const {appLanguage} = useAppLanguage();
  const colors = palettes[useTabState(state => state.colorTheme)];
  const dictionary = useDictionary();
  const {lookup, progress} = useDictionaryState(dictionary, state => state);
  const clear = dictionary.clear;
  useEffect(() => clear, [clear]);
  if (!lookup) return null;
  const hindi = appLanguage === 'hi';
  const error = lookup.error === 'download'
    ? (hindi ? 'डाउनलोड नहीं हो सका। इंटरनेट जाँचकर फिर प्रयास करें।' : 'Download failed. Check your connection and try again.')
    : (hindi ? 'शब्दकोश नहीं खुल सका। कृपया फिर प्रयास करें।' : 'Could not open the dictionary. Please try again.');
  const size = `${((dictionary.english?.downloadBytes ?? 0) / 1e6).toFixed(1)} MB`;
  return <DictionaryResult colors={colors} onClose={() => router.back()}
    dictionaryWord={lookup.word} dictionaryLanguage={lookup.language} dictionaryStatus={lookup.status}
    dictionaryError={error} dictionaryDownload={progress} meanings={lookup.meanings}
    downloadLabel={hindi ? `${size} जगह खाली होगी` : `Frees ${size}`}
    onDownload={() => {void dictionary.show(lookup.word, lookup.language, true);}}/>;
}
