import { useRouter } from 'expo-router';
import { useContext, useEffect } from 'react';
import { BookInformationContext, useBookTransfers } from '../../../BookRouteState';
import { palettes } from '../../../readingAppearance';
import { BookInformation } from '../../../BookInformation';
import { useTabState } from '../../../TabState';

export default function BookInformationSheet() {
  const router = useRouter();
  const information = useContext(BookInformationContext);
  const {download} = useBookTransfers();
  const colors = palettes[useTabState(state => state.colorTheme)];
  const clear = information?.clear;
  useEffect(() => clear, [clear]);
  if (!information) throw new Error('Missing book information provider');
  return <BookInformation {...information} busy={download !== null} colors={colors} onClose={() => router.back()}/>;
}
