import React from 'react';
import { NativeTabs } from 'expo-router/native-tabs';
import { BooksSessionProvider } from '../../BooksSession';
import ReaderProvider from '../../ReaderApp';
import { ReaderFeatureProviders } from '../../ReaderFeatureProviders';
import { useTabState } from '../../TabState';
import { useAppLanguage } from '../../AppLanguage';
import { palettes } from '../../readingAppearance';

export const unstable_settings = {initialRouteName:'(books)'};

function SectionTabs() {
  const {appLanguage}=useAppLanguage();
  const colorTheme = useTabState(state => state.colorTheme);
  const hideTabs = useTabState(state => state.hideTabs);
  return <NativeTabs hidden={hideTabs} tintColor={palettes[colorTheme].accent}>
    <NativeTabs.Trigger name="(books)"><NativeTabs.Trigger.Icon sf="book" md="menu_book"/><NativeTabs.Trigger.Label>{appLanguage==='hi'?'पुस्तकें':'Books'}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="bhakti"><NativeTabs.Trigger.Icon src={require('../../../assets/bhakti-namaste.png')} renderingMode="template"/><NativeTabs.Trigger.Label>{appLanguage==='hi'?'भक्ति':'Bhakti'}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="explore"><NativeTabs.Trigger.Icon sf="sparkles" md="explore"/><NativeTabs.Trigger.Label>{appLanguage==='hi'?'अन्वेषण':'Explore'}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="settings"><NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle"/><NativeTabs.Trigger.Label>{appLanguage==='hi'?'प्रोफ़ाइल':'Profile'}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
  </NativeTabs>;
}
export default function TabLayout() {return <BooksSessionProvider><ReaderFeatureProviders><ReaderProvider><SectionTabs/></ReaderProvider></ReaderFeatureProviders></BooksSessionProvider>;}
