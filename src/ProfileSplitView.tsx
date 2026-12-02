import { MusicControl } from './MusicControl';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SafeAreaView as TabSafeAreaView } from 'react-native-screens/experimental';
import { SectionHeader } from './SectionHeader';
import type { SettingsPage } from './profileNavigation';
import type { Palette } from './readingAppearance';

type ProfileIcon = 'language' | 'reading' | 'appearance' | 'playback' | 'music' | 'dictionary' |
  'downloads' | 'privacy' | 'walkthroughs' | 'credits' | 'account';

type Props = {
  currentPage: SettingsPage;
  selectPage(page: SettingsPage): void;
  renderSettingsPage(page: SettingsPage, inSplit?: boolean): ReactNode;
  width: number;
  appLanguage: string;
  colors: Palette;
  profileTitle: string;
  profileCard: ReactNode;
  settingsIcon(page: ProfileIcon): ReactNode;
  t(text: string): string;
};

export function ProfileSplitView({
  currentPage, selectPage, renderSettingsPage, width, appLanguage, colors,
  profileTitle, profileCard, settingsIcon, t,
}: Props) {
  const profileGroupStyle = {paddingHorizontal:12,borderRadius:16,backgroundColor:colors.white,borderColor:colors.line,borderWidth:StyleSheet.hairlineWidth};

    if (currentPage === 'menu') return renderSettingsPage('menu');
    const selectedPage = currentPage === 'chapter-images' || currentPage === 'chapter-select' ? 'reading' : currentPage;
    const items = [
      {page:'account', label:appLanguage==='hi'?'खाता':'Account', icon:'person.crop.circle'},
      {page:'language', label:t('App language'), icon:'globe'},
      {page:'reading', label:t('Reading customisation'), icon:'book'},
      {page:'appearance', label:t('App appearance'), icon:'paintpalette'},
      {page:'playback', label:t('Reading playback'), icon:'play.circle'},
      {page:'music', label:t('Music'), icon:'music.note'},
      {page:'dictionary', label:t('Dictionary'), icon:'character.book.closed'},
      {page:'downloads', label:t('Downloaded resources'), icon:'arrow.down.circle'},
      {page:'privacy', label:appLanguage === 'hi' ? 'गोपनीयता' : 'Privacy', icon:'hand.raised'},
      {page:'walkthroughs', label:appLanguage === 'hi' ? 'परिचय' : 'Walkthroughs', icon:'questionmark.circle'},
      {page:'credits', label:t('Credits'), icon:'info.circle'},
    ] as const;
    return <View style={{flex:1,flexDirection:'row',backgroundColor:colors.paper}}>
      <SafeAreaView edges={['left','bottom']} style={{width:Math.min(320,width*0.34),backgroundColor:colors.white,borderRightWidth:StyleSheet.hairlineWidth,borderRightColor:colors.line}}>
        <TabSafeAreaView edges={{top:true}} style={{flex:1}}>
        <ScrollView contentContainerStyle={{paddingHorizontal:12,paddingTop:16,paddingBottom:24}}>
          <View style={{gap:8}}>
          <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:colors.ink,marginBottom:4}}>{profileTitle}</Text>
          {profileCard}
          {[items.slice(1,6),items.slice(6,8),items.slice(8)].map(group => <View key={group[0].page} style={profileGroupStyle}>
            {group.map(item => <Pressable key={item.page} accessibilityRole="button" accessibilityState={{selected:selectedPage===item.page}} onPress={() => {
            if (selectedPage === item.page && currentPage === item.page) return;
            selectPage(item.page);
          }} style={({pressed}) => ({minHeight:52,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:12,borderRadius:10,backgroundColor:selectedPage===item.page ? colors.line : 'transparent',opacity:pressed ? 0.65 : 1})}>
            {settingsIcon(item.page)}<Text style={{fontSize:16,fontWeight:selectedPage===item.page?'600':'400',color:colors.ink,flex:1}}>{item.label}</Text>
          </Pressable>)}
          </View>)}
          </View>
        </ScrollView>
        </TabSafeAreaView>
      </SafeAreaView>
      <View style={{flex:1}}><SafeAreaView edges={['top']}><SectionHeader title={items.find(item => item.page===selectedPage)?.label ?? profileTitle} colors={colors} action={<MusicControl color={colors.ink}/>}/></SafeAreaView>{renderSettingsPage(currentPage,true)}</View>
    </View>;
}
