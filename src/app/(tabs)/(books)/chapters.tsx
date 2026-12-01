import React from 'react';
import { Stack } from 'expo-router';
import { useReaderSections } from '../../../ReaderSections';
import { useAppLanguage } from '../../../AppLanguage';
import { PassageNavigationList } from '../../../PassageNavigationList';
import { palettes } from '../../../readingAppearance';
export default function ChaptersScreen() {
  const {chapters,colorTheme}=useReaderSections();
  const {t,appLanguage}=useAppLanguage();
  const colors=palettes[colorTheme];
  return <><Stack.Screen options={{title:t('Chapters'),headerBackButtonDisplayMode:'minimal',headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},headerShadowVisible:false}}/><PassageNavigationList {...chapters} colors={colors} mode="chapters" progressLabel={appLanguage === 'hi' ? 'पढ़ने की स्थिति' : 'Reading position'}/></>;
}
