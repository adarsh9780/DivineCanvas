import React, { useCallback } from 'react';
import { Stack, useFocusEffect } from 'expo-router';
import { useReaderSections } from '../../../ReaderSections';
import { ReaderViewport } from '../../../ReaderViewport';
import { ReaderChapterButton, ReaderHeaderControls } from '../../../ReaderHeader';
import { palettes } from '../../../readingAppearance';
export default function ReaderScreen() {
  const {renderBookScreen,activateBookScreen,immersive,chapterScrubbing,colorTheme}=useReaderSections();
  const colors=palettes[colorTheme];
  useFocusEffect(useCallback(() => {activateBookScreen('read');},[activateBookScreen]));
  return <><Stack.Screen options={{gestureEnabled:!chapterScrubbing,fullScreenGestureEnabled:false,headerShown:!immersive,title:'',headerTintColor:colors.ink,headerStyle:{backgroundColor:colors.paper},headerShadowVisible:false,headerBackButtonDisplayMode:'minimal',headerBackVisible:true,headerLeft:()=><ReaderChapterButton color={colors.ink}/>,headerRight:()=><ReaderHeaderControls colors={colors}/>}}/>{renderBookScreen('read', <ReaderViewport/>)}</>;
}
