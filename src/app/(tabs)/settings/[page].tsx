import { MusicControl } from '../../../MusicControl';
import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ProfileScreen } from '../../../ProfileScreen';
import { useTabState } from '../../../TabState';
import { getProfilePage, type SettingsPage } from '../../../profileNavigation';
import { useAppLanguage } from '../../../AppLanguage';
import { palettes } from '../../../readingAppearance';
export default function SettingsDetail() {
  const {page}=useLocalSearchParams<{page:string}>();
  const colorTheme=useTabState(state => state.colorTheme);
  const {t,appLanguage}=useAppLanguage();
  const {width}=useWindowDimensions();
  const isWideIPad=Platform.OS==='ios' && Platform.isPad && width>=700;
  const labels:Record<Exclude<SettingsPage,'menu'>,string>={account:appLanguage==='hi'?'खाता':'Account',reading:t('Reading customisation'),appearance:t('App appearance'),playback:t('Reading playback'),music:t('Music'),downloads:t('Downloaded resources'),walkthroughs:appLanguage==='hi'?'परिचय':'Walkthroughs',dictionary:t('Dictionary'),language:t('App language'),credits:t('Credits'),privacy:appLanguage==='hi'?'गोपनीयता':'Privacy','chapter-images':appLanguage==='hi'?'अध्याय के चित्र':'Chapter images','chapter-select':appLanguage==='hi'?'अध्याय चुनें':'Choose chapter'};
  const selected=getProfilePage(page);
  const colors=palettes[colorTheme];
  return <><Stack.Screen options={{headerShown:!isWideIPad,title:labels[selected],headerRight:()=><MusicControl color={colors.ink}/>,headerBackButtonDisplayMode:'minimal',headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},headerShadowVisible:false}}/><ProfileScreen page={selected}/></>;
}
