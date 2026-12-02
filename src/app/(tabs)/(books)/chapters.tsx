import React, { useContext } from 'react';
import { Stack } from 'expo-router';
import { ChapterNavigationContext } from '../../../BookRouteState';
import { useTabState } from '../../../TabState';
import { useAppLanguage } from '../../../AppLanguage';
import { PassageNavigationList } from '../../../PassageNavigationList';
import { palettes } from '../../../readingAppearance';
export default function ChaptersScreen() {
  const chapters=useContext(ChapterNavigationContext);
  const {t,appLanguage}=useAppLanguage();
  const colors=palettes[useTabState(state => state.colorTheme)];
  if (!chapters) throw new Error('Missing chapter navigation provider');
  return <><Stack.Screen options={{title:t('Chapters'),headerBackButtonDisplayMode:'minimal',headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},headerShadowVisible:false}}/><PassageNavigationList {...chapters} colors={colors} mode="chapters" progressLabel={appLanguage === 'hi' ? 'पढ़ने की स्थिति' : 'Reading position'}/></>;
}
