import React, { useCallback, useContext } from 'react';
import { Stack, useFocusEffect, useIsFocused } from 'expo-router';
import { SavedPassagesContext } from '../../../BookRouteState';
import { BooksSurface } from '../../../BooksSurface';
import { useTabState } from '../../../TabState';
import { useAppLanguage } from '../../../AppLanguage';
import { PassageNavigationList } from '../../../PassageNavigationList';
import { palettes } from '../../../readingAppearance';
export default function SavedScreen() {
  const saved=useContext(SavedPassagesContext);
  const activate=saved?.activate;
  const focused = useIsFocused();
  const {t}=useAppLanguage(); const colors=palettes[useTabState(state => state.colorTheme)];
  useFocusEffect(useCallback(() => {activate?.();},[activate]));
  if (!saved) throw new Error('Missing saved passages provider');
  return <><Stack.Screen options={{headerShown:true,title:t('Saved passages'),headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},headerShadowVisible:false,headerBackButtonDisplayMode:'minimal'}}/><BooksSurface focused={focused}><PassageNavigationList items={saved.items()} onSelect={saved.onSelect} colors={colors}
    mode="saved" progressLabel={t('Reading position')} emptyLabel={t('Nothing saved yet. Tap the heart while reading to save a passage.')}/></BooksSurface></>;
}
