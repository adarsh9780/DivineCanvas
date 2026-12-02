import { useRouter } from 'expo-router';
import { palettes } from '../../../readingAppearance';
import { DictionaryResult } from '../../../DictionaryResult';
import React, { useEffect, useRef } from 'react';
import { useReaderSections } from '../../../ReaderSections';
export default function NativeSheet() {
  const router = useRouter();
  const {colorTheme,dictionaryResult, clearDictionary} = useReaderSections();
  const cleanup = useRef(clearDictionary);
  useEffect(() => { const close = cleanup.current; return () => close(); }, []);
  return <DictionaryResult {...dictionaryResult} colors={palettes[colorTheme]} onClose={() => router.back()}/>;
}
