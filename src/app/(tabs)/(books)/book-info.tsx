import { useRouter } from 'expo-router';
import { palettes } from '../../../readingAppearance';
import { BookInformation } from '../../../BookInformation';
import React, { useEffect, useRef } from 'react';
import { useReaderSections } from '../../../ReaderSections';
export default function NativeSheet() {
  const router = useRouter();
  const {colorTheme,bookInformation, clearBookInfo} = useReaderSections();
  const cleanup = useRef(clearBookInfo);
  useEffect(() => { const close = cleanup.current; return () => close(); }, []);
  return <BookInformation {...bookInformation} colors={palettes[colorTheme]} onClose={() => router.back()}/>;
}
