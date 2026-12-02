import { useBookCatalogState, useBookCatalogStore } from './useBookCatalog';
import { useDictionary, useDictionaryState } from './DictionaryState';
import { useMemo, type ReactNode } from 'react';
import { Alert, FlatList, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { FilterImage } from 'react-native-svg/filter-image';
import { downloadProgressLabel } from './downloadProgress';
import { useAppLanguage } from './AppLanguage';
import { useTabState } from './TabState';
import { MusicControl } from './MusicControl';
import { MusicReorderRow } from './MusicReorderRow';
import { MusicPreview } from './MusicPreview';
import { DEFAULT_MUSIC_ID, MUSIC_TRACKS } from './musicLibrary';
import { accountEnabled } from './accountSession';
import { readingSyncAvailable } from './readingSync';
import { ProfileAccountPanel, ProfileLanguagePanel, ProfileWalkthroughPanel } from './ProfilePanels';
import { ProfileCredits, ProfilePrivacy } from './ProfileDisclosures';
import { ProfileMenu } from './ProfileMenu';
import { ProfileSplitView } from './ProfileSplitView';
import { SectionHeader } from './SectionHeader';
import { VoiceModels, VoiceModelStorage } from './VoiceModels';
import { clearSpeechCache, speechCacheSize } from './speech/speechCache';
import { chapterImageKey } from './chapterBackgrounds';
import { backgrounds, backgroundLabels, palettes, fontSizes, type Palette } from './readingAppearance';
import type { ProfileNavigation } from './useProfileNavigation';
import type { SettingsPage } from './profileNavigation';

import { shallowEqual } from './featureScope';
import { useAppearanceState } from './useReadingAppearance';
import { useBooksSession } from './BooksSession';
import { useStoreSelector } from './useStoreSelector';
import { useProfileNavigationState } from './useProfileNavigation';
import { useReaderWalkthroughState } from './useReaderWalkthrough';
import { usePlaybackPreferencesState } from './usePlaybackPreferences';
import { useMusicLibraryState } from './useMusicLibrary';
import { useChapterImageNavigationState, useDownloadedResourcesState, useReadingAccountState, useReadingVoiceState } from './readerFeatureScopes';

type ProfilePresentation = {
  colors:Palette;
  styles:ReturnType<typeof createStyles>;
  appLanguage:ReturnType<typeof useAppLanguage>['appLanguage'];
  t(english:string):string;
  settingsScrollProps:ProfileNavigation['settingsScrollProps'];
  profileCard:ReactNode;
  downloadedResourcesRow(grouped?:boolean):ReactNode;
  removeResourceButton(title:string,onPress:()=>void):ReactNode;
  settingsIcon(page:keyof typeof profileIcons):ReactNode;
};
const profileIcons = {
    account:{ios:'person.crop.circle',android:'account_circle'},
    language:{ios:'globe',android:'language'}, reading:{ios:'book',android:'menu_book'},
    appearance:{ios:'paintpalette',android:'palette'}, playback:{ios:'play.circle',android:'play_circle'},
    music:{ios:'music.note',android:'music_note'}, dictionary:{ios:'character.book.closed',android:'dictionary'},
    downloads:{ios:'arrow.down.circle',android:'download'}, privacy:{ios:'hand.raised',android:'privacy_tip'},
    walkthroughs:{ios:'questionmark.circle',android:'help_outline'}, credits:{ios:'info.circle',android:'info'},
} as const;

export function ProfileScreen({page}: {page:SettingsPage}) {
  const colorTheme = useTabState(value => value.colorTheme);
  const colors = palettes[colorTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {appLanguage,t} = useAppLanguage();
  const profileTitle = appLanguage === 'hi' ? 'प्रोफ़ाइल' : 'Profile';
  const profile = useReadingAccountState(state => state.profile);
  const navigation = useProfileNavigationState(state => state, shallowEqual);
  const resourceBytes = useDownloadedResourcesState(state => state.resourceBytes);
  const {openSettingsPage,closeSettingsPage,settingsScrollProps} = navigation;
  const settingsIcon = (page:keyof typeof profileIcons) => <SymbolView name={{...profileIcons[page],web:profileIcons[page].android}} size={22} tintColor={colors.accent} accessible={false}/>;
  const profileCard = accountEnabled && <Pressable accessibilityRole="button" onPress={() => openSettingsPage('account')}
    style={({pressed}) => ({flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:18,backgroundColor:colors.white,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,opacity:pressed?0.65:1})}>
    <View style={{width:54,height:54,borderRadius:27,alignItems:'center',justifyContent:'center',backgroundColor:colors.paper}}>
      <SymbolView name={{ios:'person.fill',android:'person',web:'person'}} size={30} tintColor={colors.accent} accessible={false}/>
    </View>
    <View style={{flex:1,gap:4}}>
      <Text style={{fontSize:23,fontWeight:'700',color:colors.ink}}>{profile?.name || (profile ? (appLanguage==='hi'?'अपना नाम जोड़ें':'Add your name') : (appLanguage==='hi'?'साइन इन करें':'Sign in'))}</Text>
      <Text style={styles.settingsMenuDescription}>{profile?.email || (appLanguage==='hi'?'ईमेल कोड से साइन इन करें':'Sign in with an email code')}</Text>
    </View>
    <Text accessible={false} style={styles.arrow}>›</Text>
  </Pressable>;

  function downloadedResourcesRow(grouped=true) {
    const total = resourceBytes;
    const size = `${(total/1e6).toLocaleString(appLanguage,{maximumFractionDigits:1})} MB`;
    return <View style={grouped?{marginTop:16}:undefined}>
      {grouped && <Text accessibilityRole="header" style={styles.readingHeading}>{appLanguage==='hi'?'स्टोरेज':'Storage'}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={`${t("Downloaded resources")}, ${size}`} onPress={()=>openSettingsPage('downloads')} style={({pressed})=>[{minHeight:52,flexDirection:'row',alignItems:'center',gap:8},pressed && {opacity:0.65}]}>
        <Text style={[styles.settingsMenuTitle,grouped && {flex:1}]}>{t("Downloaded resources")}</Text>
        {grouped && <Text style={styles.settingsMenuDescription}>{size}</Text>}
        <Text accessible={false} style={styles.settingsChevron}>›</Text>
      </Pressable>
    </View>;
  }
  function removeResourceButton(title:string,onPress:()=>void) {
    return <Pressable accessibilityRole="button" accessibilityLabel={`${t("Remove download")} · ${title}`} onPress={onPress} hitSlop={4} style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
      <SymbolView name={{ios:'trash',android:'delete_outline',web:'delete_outline'}} size={19} tintColor={colors.muted}/>
    </Pressable>;
  }
  const presentation = {colors,styles,appLanguage,t,settingsScrollProps,profileCard,settingsIcon,downloadedResourcesRow,removeResourceButton};
  const renderPage = (settingsPage:SettingsPage,inSplit=false) => <SafeAreaView style={styles.settingsScreen} edges={!inSplit && settingsPage !== 'menu' ? ['left','right','bottom'] : ['top','left','right','bottom']}>
        {inSplit && (settingsPage === 'chapter-images' || settingsPage === 'chapter-select') && <View style={styles.settingsNavigationHeader}>
          {(!inSplit || settingsPage === 'chapter-images' || settingsPage === 'chapter-select') && <Pressable accessibilityRole="button" accessibilityLabel={t("Back to settings")} onPress={closeSettingsPage} style={styles.settingsBackButton}><Text style={styles.backIcon}>‹</Text></Pressable>}
          <Text accessibilityRole="header" style={styles.settingsNavigationTitle}>{settingsPage === 'chapter-images' ? (appLanguage==='hi'?'अध्याय के चित्र':'Chapter images') : settingsPage === 'chapter-select' ? (appLanguage==='hi'?'अध्याय चुनें':'Choose chapter') : settingsPage === 'walkthroughs' ? (appLanguage==='hi'?'परिचय':'Walkthroughs') : settingsPage === 'language' ? t("App language") : settingsPage === 'credits' ? t("Credits") : settingsPage === 'privacy' ? (appLanguage === 'hi' ? 'गोपनीयता' : 'Privacy') : settingsPage === 'reading' ? t("Reading customisation") : settingsPage === 'appearance' ? t("App appearance") : settingsPage === 'playback' ? t("Reading playback") : settingsPage === 'music' ? t("Music") : settingsPage === 'downloads' ? t("Downloaded resources") : settingsPage === 'dictionary' ? t("Dictionary") : t("Settings")}</Text>
        </View>}
        {settingsPage === 'menu' && <SectionHeader title={profileTitle} colors={colors} action={<MusicControl color={colors.ink}/>}/>}
    {renderPanel(settingsPage,presentation)}
  </SafeAreaView>;
  return navigation.isWideIPad
    ? <ProfileSplitView currentPage={navigation.currentPage} selectPage={navigation.selectPage}
        renderSettingsPage={renderPage} width={navigation.width} appLanguage={appLanguage} colors={colors}
        profileTitle={profileTitle} profileCard={profileCard} settingsIcon={settingsIcon} t={t}/>
    : renderPage(page);
}

function renderPanel(page:SettingsPage,presentation:ProfilePresentation) {
  switch(page) {
    case "account": return <ProfileAccountPage presentation={presentation}/>;
    case "menu": return <ProfileMenuPage presentation={presentation}/>;
    case "walkthroughs": return <ProfileWalkthroughsPage presentation={presentation}/>;
    case "language": return <ProfileLanguagePage presentation={presentation}/>;
    case "privacy": return <ProfilePrivacyPage presentation={presentation}/>;
    case "credits": return <ProfileCreditsPage presentation={presentation}/>;
    case "dictionary": return <ProfileDictionaryPage presentation={presentation}/>;
    case "downloads": return <ProfileDownloadsPage presentation={presentation}/>;
    case "playback": return <ProfilePlaybackPage presentation={presentation}/>;
    case "music": return <ProfileMusicPage presentation={presentation}/>;
    case "chapter-select": return <ProfileChapterSelectPage presentation={presentation}/>;
    case "chapter-images": return <ProfileChapterImagesPage presentation={presentation}/>;
    case "reading": return <ProfileReadingPage presentation={presentation}/>;
    case "appearance": return <ProfileAppearancePage presentation={presentation}/>;
  }
}

function ProfileAccountPage({presentation:{colors,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  const {updateProfile,readingSyncEnabled,setReadingSync} = useReadingAccountState(
    ({updateProfile,readingSyncEnabled,setReadingSync}) => ({updateProfile,readingSyncEnabled,setReadingSync}), shallowEqual,
  );
  const onSaved = useProfileNavigationState(state => state.afterSave);
  return <ProfileAccountPanel colors={colors} scrollProps={settingsScrollProps('account')}
          onProfileChange={updateProfile} syncEnabled={readingSyncEnabled} onSyncChange={readingSyncAvailable ? setReadingSync : undefined}
          onSaved={onSaved}/>;
}

function ProfileMenuPage({presentation:{colors,appLanguage,t,settingsScrollProps,profileCard,settingsIcon}}: {presentation: ProfilePresentation}) {
  const openSettingsPage = useProfileNavigationState(state => state.openSettingsPage);
  return <ProfileMenu colors={colors} appLanguage={appLanguage} t={t} profileCard={profileCard}
          scrollProps={settingsScrollProps('menu')} settingsIcon={settingsIcon} openSettingsPage={openSettingsPage}/>;
}

function ProfileWalkthroughsPage({presentation:{colors,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  const {walkthroughSaving,resetWalkthrough} = useReaderWalkthroughState(({walkthroughSaving,resetWalkthrough}) => ({walkthroughSaving,resetWalkthrough}), shallowEqual);
  return <ProfileWalkthroughPanel colors={colors} scrollProps={settingsScrollProps('walkthroughs')}
          walkthroughSaving={walkthroughSaving} resetWalkthrough={resetWalkthrough}/>;
}

function ProfileLanguagePage({presentation:{colors,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  return <ProfileLanguagePanel colors={colors} scrollProps={settingsScrollProps('language')}/>;
}

function ProfilePrivacyPage({presentation:{colors,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  return <ProfilePrivacy colors={colors} scrollProps={settingsScrollProps('privacy')}/>;
}

function ProfileCreditsPage({presentation:{colors,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  return <ProfileCredits colors={colors} scrollProps={settingsScrollProps('credits')}/>;
}

function ProfileDictionaryPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps,downloadedResourcesRow}}: {presentation: ProfilePresentation}) {
  const {freedStorage,installDictionaryFromSettings} = useDownloadedResourcesState(({freedStorage,installDictionaryFromSettings}) => ({freedStorage,installDictionaryFromSettings}), shallowEqual);
  const dictionary = useDictionary();
  const dictionaryDownload = useDictionaryState(dictionary, state => state.progress);
  const dictionaryInstalled = useDictionaryState(dictionary, state => state.installed);
  const englishDictionary = dictionary.english;
  return <ScrollView {...settingsScrollProps('dictionary')} contentContainerStyle={styles.settingsList}>
          <View style={styles.settingsListRow}>
            <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("English dictionary")}</Text><Text style={styles.settingsMenuDescription}>{dictionaryDownload !== null ? `${appLanguage === 'hi' ? 'डाउनलोड हो रहा है' : 'Downloading'} ${Math.round(dictionaryDownload*100)}%` : freedStorage(dictionaryInstalled ? (englishDictionary?.installedBytes() ?? 0) : (englishDictionary?.downloadBytes ?? 0))}</Text></View>
            {dictionaryInstalled && !englishDictionary?.canUpgrade() ? downloadedResourcesRow(false) : dictionaryDownload === null && <Pressable accessibilityRole="button" accessibilityLabel={t("Download English dictionary")} onPress={()=>void installDictionaryFromSettings()}><Text style={styles.downloadCancel}>{englishDictionary?.canUpgrade() ? (appLanguage === 'hi' ? 'अपडेट' : 'Update') : t("Download")}</Text></Pressable>}
          </View>
          <Text style={styles.imageHelp}>{t("Double-tap an English word while reading to look it up. Hindi and Sanskrit dictionaries are not available yet.")}</Text>
        </ScrollView>;
}

function ProfileDownloadsPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps,removeResourceButton}}: {presentation: ProfilePresentation}) {
  const {runtimeAvailable,voiceSelections,removeModel,voiceDownload} = useReadingVoiceState(
    ({runtimeAvailable,voiceSelections,removeModel,voiceDownload}) => ({runtimeAvailable,voiceSelections,removeModel,voiceDownload}), shallowEqual,
  );
  const {confirmRemoveBook,freedStorage,confirmRemoveDictionary,speechCacheBytes,setSpeechCacheBytes}
    = useDownloadedResourcesState(state => state, shallowEqual);
  const {downloadedMusic,deleteMusic} = useMusicLibraryState(({downloadedMusic,deleteMusic}) => ({downloadedMusic,deleteMusic}), shallowEqual);
  const catalog = useBookCatalogStore();
  const {books, installedBooks} = useBookCatalogState(catalog, state => state.library);
  const dictionary = useDictionary();
  const dictionaryDownload = useDictionaryState(dictionary, state => state.progress);
  const dictionaryInstalled = useDictionaryState(dictionary, state => state.installed);
  const englishDictionary = dictionary.english;
  return <ScrollView {...settingsScrollProps('downloads')} contentContainerStyle={styles.settingsList}>
          {runtimeAvailable && <VoiceModelStorage colors={colors} selections={voiceSelections} onRemove={removeModel} storageBusy={voiceDownload!==null}/>}
          <Text accessibilityRole="header" style={[styles.readingHeading,{marginTop:16}]}>{appLanguage==='hi'?'किताबें':'Books'}</Text>
          {books.filter(book=>installedBooks[book.id]).map(book=>
            <View key={book.id} style={styles.settingsListRow}>
              <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t(book.title)}</Text><Text style={styles.settingsMenuDescription}>{(installedBooks[book.id].bytes/1e6).toFixed(1)} MB</Text></View>
              {removeResourceButton(t(book.title),()=>confirmRemoveBook(book))}
            </View>)}
          <Text accessibilityRole="header" style={[styles.readingHeading,{marginTop:16}]}>{appLanguage==='hi'?'संगीत':'Music'}</Text>
          {MUSIC_TRACKS.filter(track=>track.id!==DEFAULT_MUSIC_ID && downloadedMusic[track.id]).map(track=>
            <View key={track.id} style={styles.settingsListRow}>
              <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{track.title}</Text><Text style={styles.settingsMenuDescription}>{(track.bytes/1e6).toFixed(1)} MB</Text></View>
              {removeResourceButton(track.title,()=>Alert.alert(t("Remove download?"),`${track.title} · ${freedStorage(track.bytes)}\n\n${appLanguage==='hi'?'यह गीत ऑफ़लाइन संगीत सूची से हट जाएगा। आप इसे फिर डाउनलोड कर सकते हैं।':'This track will be removed from your offline music queue. You can download it again.'}`,[{text:t("Cancel"),style:'cancel'},{text:t("Remove download"),style:'destructive',onPress:()=>deleteMusic(track)}]))}
            </View>)}
          <View style={styles.settingsListRow}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("English dictionary")}</Text><Text style={styles.settingsMenuDescription}>{dictionaryDownload !== null ? `${appLanguage === 'hi' ? 'डाउनलोड हो रहा है' : 'Downloading'} ${Math.round(dictionaryDownload*100)}%` : freedStorage(dictionaryInstalled ? (englishDictionary?.installedBytes() ?? 0) : (englishDictionary?.downloadBytes ?? 0))}</Text></View>
            {dictionaryInstalled && dictionaryDownload === null && removeResourceButton(t("English dictionary"),confirmRemoveDictionary)}
          </View>
          <View style={styles.settingsListRow}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'पठन ऑडियो कैश':'Narration cache'}</Text><Text style={styles.settingsMenuDescription}>{`${(speechCacheBytes/1000000).toFixed(1)} MB`}</Text></View><Pressable accessibilityRole="button" onPress={() => Alert.alert(appLanguage==='hi'?'पठन ऑडियो कैश साफ़ करें?':'Clear narration cache?',appLanguage==='hi'?'ज़रूरत पड़ने पर पठन ऑडियो फिर तैयार होगा।':'Read-aloud audio will be generated again as needed.',[
            {text:t("Cancel"),style:'cancel'},
            {text:appLanguage==='hi'?'साफ़ करें':'Clear',style:'destructive',onPress:()=>{try {clearSpeechCache(); const remaining=speechCacheSize(); setSpeechCacheBytes(remaining); if (remaining>0) Alert.alert(appLanguage==='hi'?'कैश साफ़ हो रहा है':'Clearing narration cache',appLanguage==='hi'?'उपयोग में मौजूद ऑडियो सुरक्षित रूप से हटाया जाएगा।':'Audio still in use will be cleared after playback releases it.');} catch {Alert.alert(appLanguage==='hi'?'कैश साफ़ नहीं हुआ':'Could not clear cache');}}},])}><Text style={styles.downloadCancel}>{appLanguage==='hi'?'साफ़ करें':'Clear'}</Text></Pressable></View>
          <Text style={styles.imageHelp}>{t("The dictionary can be downloaded when you double-tap an English word. Removing a resource does not remove your saved verses or notes.")}</Text>
        </ScrollView>;
}

function ProfilePlaybackPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps,downloadedResourcesRow}}: {presentation: ProfilePresentation}) {
  const {backgroundPlaybackAvailable,stopReadAloud,runtimeAvailable,voiceSelections,updateVoiceSelections,downloadModel,
    previewVoice,beginPreview,downloadingModel,voiceDownload,cancelVoiceDownload,modelRevision}
    = useReadingVoiceState(state => state, shallowEqual);
  const {backgroundReadingAudio,setBackgroundReadingAudio,autoScrollEnabled,setAutoScrollEnabled,autoScrollSeconds,setAutoScrollSeconds}
    = usePlaybackPreferencesState(({backgroundReadingAudio,setBackgroundReadingAudio,autoScrollEnabled,setAutoScrollEnabled,autoScrollSeconds,setAutoScrollSeconds}) =>
      ({backgroundReadingAudio,setBackgroundReadingAudio,autoScrollEnabled,setAutoScrollEnabled,autoScrollSeconds,setAutoScrollSeconds}), shallowEqual);
  return <ScrollView {...settingsScrollProps('playback')} contentContainerStyle={styles.settingsList}>
          {backgroundPlaybackAvailable && <View style={styles.settingsListRow}>
            <View style={styles.settingsMenuText}>
              <Text style={styles.settingsMenuTitle}>{t("Background read-aloud")}</Text>
              <Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'जब पढ़कर सुनाना चालू हो, तब लॉक स्क्रीन पर आवाज़ और संगीत जारी रखें।':'When read-aloud is playing, continue the voice and music on the lock screen.'}</Text>
            </View>
            <Switch accessibilityLabel={t("Background read-aloud")} value={backgroundReadingAudio} onValueChange={setBackgroundReadingAudio} trackColor={{true: colors.accent}} />
          </View>}
          <View style={styles.settingsListRow}>
            <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Auto-scroll")}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'समय पूरा होने पर अगला अंश दिखाएँ। पढ़कर सुनाने पर आवाज़ पूरी होने के बाद आगे बढ़ेगा।':'Move to the next passage after a set time. Read-aloud advances when the voice finishes.'}</Text></View>
            <Switch accessibilityLabel={t("Auto-scroll")} value={autoScrollEnabled} onValueChange={value => {if (value) stopReadAloud(); setAutoScrollEnabled(value);}} trackColor={{true: colors.accent}} />
          </View>
          <View style={{paddingVertical:18,opacity:autoScrollEnabled?1:0.45}}>
            <View style={styles.blurHeading}><Text style={styles.settingsMenuTitle}>{t("Time per passage")}</Text><Text style={styles.settingsMenuDescription}>{autoScrollSeconds} {t("seconds")}</Text></View>
            <Slider disabled={!autoScrollEnabled} accessibilityLabel={t("Time per passage")} accessibilityValue={{min:3,max:30,now:autoScrollSeconds,text:`${autoScrollSeconds} ${t("seconds")}`}} minimumValue={3} maximumValue={30} step={1} value={autoScrollSeconds} onValueChange={value => {if(value!==autoScrollSeconds){void Haptics.selectionAsync().catch(()=>{});setAutoScrollSeconds(value);}}} minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.line} thumbTintColor={colors.accent} tapToSeek style={styles.blurSlider}/>
            <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={styles.settingsMenuDescription}>3 s</Text><Text style={styles.settingsMenuDescription}>30 s</Text></View>
          </View>
          <View style={{height:1,backgroundColor:colors.line}} />
          {runtimeAvailable && downloadedResourcesRow()}
          {runtimeAvailable && <VoiceModels colors={colors} selections={voiceSelections} onChange={updateVoiceSelections} onDownload={downloadModel} onPreview={previewVoice} beginPreview={beginPreview} downloading={downloadingModel} progress={voiceDownload} onCancel={cancelVoiceDownload} revision={modelRevision} />}
          {!runtimeAvailable && <Text style={styles.imageHelp}>{t("Reading aloud requires a development build.")}</Text>}
        </ScrollView>;
}

function ProfileMusicPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps,downloadedResourcesRow}}: {presentation: ProfilePresentation}) {
  const {musicDragging,shuffleMusic,musicQueue,downloadedMusic,musicDownloads,selectMusic,musicRowLayouts,dropMusic,reorderMusic,setMusicDragging,previewMusic,setPreviewMusic,setPreviewState,previewScope,installMusic} = useMusicLibraryState(state => state, shallowEqual);
  const {musicDefaultEnabled,setMusicDefaultEnabled,musicEverywhere,setMusicEverywhere,musicVolume,setMusicVolume,musicOrder,musicExcluded}
    = usePlaybackPreferencesState(({musicDefaultEnabled,setMusicDefaultEnabled,musicEverywhere,setMusicEverywhere,musicVolume,setMusicVolume,musicOrder,musicExcluded}) =>
      ({musicDefaultEnabled,setMusicDefaultEnabled,musicEverywhere,setMusicEverywhere,musicVolume,setMusicVolume,musicOrder,musicExcluded}), shallowEqual);
  return <ScrollView {...settingsScrollProps('music')} scrollEnabled={!musicDragging} contentContainerStyle={styles.settingsList}>
          <View style={styles.settingsListRow}>
            <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'संगीत अपने आप चलाएँ':'Play music automatically'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'ऐप खोलने पर लागू होने वाली पसंद।':'Sets the default when you open the app.'}</Text></View>
            <Switch accessibilityLabel={appLanguage==='hi'?'संगीत अपने आप चलाएँ':'Play music automatically'} value={musicDefaultEnabled} onValueChange={setMusicDefaultEnabled} trackColor={{true: colors.accent}} />
          </View>
          <View style={styles.settingsListRow}>
            <View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'पूरे ऐप में संगीत':'Music throughout the app'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'पढ़ने की स्क्रीन के बाहर भी संगीत चलता रहता है।':'Keep music playing when you leave the reader.'}</Text></View>
            <Switch accessibilityLabel={appLanguage==='hi'?'पूरे ऐप में संगीत':'Music throughout the app'} value={musicEverywhere} onValueChange={setMusicEverywhere} trackColor={{true: colors.accent}} />
          </View>
          <View style={{paddingVertical: 18}}>
            <View style={styles.blurHeading}><Text style={styles.settingsMenuTitle}>{t("Music volume")}</Text><Text style={styles.settingsMenuDescription}>{Math.round(musicVolume * 100)}%</Text></View>
            <Slider accessibilityLabel={t("Music volume")} accessibilityValue={{min:0,max:100,now:Math.round(musicVolume*100)}} minimumValue={0} maximumValue={1} step={0.01} value={musicVolume} onValueChange={value => setMusicVolume(value)} onSlidingComplete={value => setMusicVolume(value, true)} minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.line} thumbTintColor={colors.accent} tapToSeek style={styles.blurSlider}/>

          </View>
          <View style={styles.settingsListRow}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'संगीत शफ़ल करें':'Shuffle music'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'चुने हुए गीतों का क्रम बदलें।':'Shuffle the order of selected tracks.'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={appLanguage==='hi'?'चुने हुए गीत शफ़ल करें':'Shuffle selected tracks'} onPress={shuffleMusic} style={{minHeight:44,paddingHorizontal:12,justifyContent:'center'}}><Text style={{color:colors.accent,fontWeight:'600'}}>{appLanguage==='hi'?'शफ़ल':'Shuffle'}</Text></Pressable></View>
          {downloadedResourcesRow()}
          <View style={{paddingTop:24,gap:4}}><Text accessibilityRole="header" style={styles.settingsMenuTitle}>{appLanguage==='hi'?'संगीत संग्रह':'Music library'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'गीत चुनें, सुनें या क्रम बदलने के लिए हैंडल खींचें।':'Select tracks to play, preview them, or drag the handle to reorder.'}</Text></View>
          {[...musicQueue,...musicOrder.filter(id => !downloadedMusic[id])].map(id => {
            const track=MUSIC_TRACKS.find(item => item.id===id); if (!track) return null;
            const installed=!!downloadedMusic[id], progress=musicDownloads[id];
            const chosen=!musicExcluded.includes(id);
            const trackContent=<Pressable accessibilityRole={installed?'checkbox':'text'} accessibilityState={installed?{checked:chosen}:undefined} disabled={!installed} onPress={() => selectMusic(track)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:4}}>
              {installed && <SymbolView name={{ios:chosen?'checkmark.circle.fill':'circle',android:chosen?'check_circle':'radio_button_unchecked',web:chosen?'check_circle':'radio_button_unchecked'}} tintColor={chosen?colors.accent:colors.muted} size={20} accessible={false}/>}
              <View style={{flex:1,gap:4}}><Text style={{fontSize:16,lineHeight:22,color:colors.ink}}>{track.title}</Text><Text style={{fontSize:13,lineHeight:19,color:colors.muted}}>{track.artist} · {(track.bytes/1000000).toFixed(1)} MB{track.id===DEFAULT_MUSIC_ID ? (appLanguage==='hi'?' · शामिल':' · Included') : ''}</Text></View>
            </Pressable>;
            return <MusicReorderRow key={id} id={id} colors={colors} draggable={installed && musicQueue.length>1} label={`${appLanguage==='hi'?'क्रम बदलें':'Reorder'} ${track.title}`} hint={appLanguage==='hi'?'क्रम बदलने के लिए खींचें। पहुँच क्रियाओं से ऊपर या नीचे ले जाएँ।':'Drag to change playback order. Use accessibility actions to move up or down.'} moveUpLabel={appLanguage==='hi'?'ऊपर ले जाएँ':'Move up'} moveDownLabel={appLanguage==='hi'?'नीचे ले जाएँ':'Move down'} onMeasure={(key,y,rowHeight) => {musicRowLayouts.current[key]={y,height:rowHeight};}} onDrop={dropMusic} onMove={reorderMusic} onDragChange={setMusicDragging}>
              {trackContent}
              {installed && <Pressable accessibilityRole="button" accessibilityLabel={`${previewMusic===id ? (appLanguage==='hi'?'पूर्वावलोकन रोकें':'Stop preview') : (appLanguage==='hi'?'पूर्वावलोकन चलाएँ':'Play preview')} ${track.title}`} onPress={() => setPreviewMusic(previewMusic===id ? null : id)} style={{width:44,height:48,alignItems:'center',justifyContent:'center'}}><SymbolView name={{ios:previewMusic===id?'pause.circle':'play.circle',android:previewMusic===id?'pause_circle':'play_circle',web:previewMusic===id?'pause_circle':'play_circle'}} size={24} tintColor={colors.accent} accessible={false}/></Pressable>}
              {previewMusic===id && <MusicPreview track={track} onFinish={() => setPreviewMusic(null)} onClose={() => setPreviewState(current => current?.id===id && current.scope===previewScope ? null : current)}/>}
              {!installed && (progress!==undefined ? <Text accessibilityRole="progressbar" accessibilityLabel={`${track.title} ${appLanguage==='hi'?'डाउनलोड हो रहा है':'downloading'}`} accessibilityValue={{min:0,max:100,now:Math.round(progress*100)}} style={{color:colors.muted}}>{downloadProgressLabel(progress,appLanguage==='hi')}</Text> : <Pressable accessibilityRole="button" accessibilityLabel={`${appLanguage==='hi'?'डाउनलोड करें':'Download'} ${track.title}, ${(track.bytes/1000000).toFixed(1)} MB`} onPress={() => void installMusic(track)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:8}}><Text style={{color:colors.accent,fontWeight:'600'}}>{appLanguage==='hi'?'डाउनलोड':'Download'}</Text></Pressable>)}
            </MusicReorderRow>;
          })}
          <Text style={[styles.imageHelp,{paddingVertical:16}]}>{appLanguage==='hi'?'गीत Creative Commons Attribution 4.0 के अंतर्गत हैं। विवरण क्रेडिट में देखें।':'Tracks are licensed under Creative Commons Attribution 4.0. See Credits for sources.'}</Text>
        </ScrollView>;
}

function localizeChapter(title:string, appLanguage:string, t:(text:string)=>string) {
  return appLanguage === 'hi' ? t(title).replace(/Vol\. ([IVX]+) · Chapter (.+)/, 'खंड $1 · अध्याय $2') : title;
}

function ProfileChapterSelectPage({presentation:{colors,styles,appLanguage,t}}: {presentation: ProfilePresentation}) {
  const {chapterSearch,setChapterSearch,pickerBookId,pickerChapter,setPickerChapter} = useAppearanceState(
    ({chapterSearch,setChapterSearch,pickerBookId,pickerChapter,setPickerChapter}) =>
      ({chapterSearch,setChapterSearch,pickerBookId,pickerChapter,setPickerChapter}), shallowEqual,
  );
  const catalog = useBookCatalogStore();
  const books = useBookCatalogState(catalog, state => state.library.books);
  const pickerBook = books.find(book => book.id===pickerBookId) ?? books[0];
  const closeSettingsPage = useProfileNavigationState(state => state.closeSettingsPage);
  const localChapter = (title:string) => localizeChapter(title, appLanguage, t);
  return <View style={{flex:1,paddingHorizontal:24}}>
          <TextInput accessibilityLabel={appLanguage==='hi'?'अध्याय खोजें':'Search chapters'} value={chapterSearch} onChangeText={setChapterSearch} placeholder={appLanguage==='hi'?'अध्याय संख्या या नाम खोजें':'Search chapter number or title'} placeholderTextColor={colors.muted} style={{color:colors.ink,borderBottomWidth:1,borderColor:colors.line,paddingVertical:14,fontSize:16}} />
          <FlatList keyboardShouldPersistTaps="handled" data={pickerBook.chapters.filter(chapter => `${chapter.number} ${chapter.title} ${chapter.detail ?? ''}`.toLowerCase().includes(chapterSearch.trim().toLowerCase()))} keyExtractor={chapter => String(chapter.number)} renderItem={({item}) => <Pressable accessibilityRole="button" accessibilityState={{selected:pickerChapter===item.number}} onPress={() => {setPickerChapter(item.number); closeSettingsPage();}} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'अध्याय':'Chapter'} {item.number}</Text><Text style={styles.settingsMenuDescription}>{localChapter(item.title)}</Text></View>{pickerChapter===item.number && <Text style={styles.choiceCheck}>✓</Text>}</Pressable>} />
        </View>;
}

function ProfileChapterImagesPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  const {imagePickerReturn,pickerBookId,setPickerBookId,setPickerChapter,setShuffleMessage,setChapterSearch,
    pickerChapter,chapterOverrides,updateChapterImage,bookImages,shuffleChapterImages,shuffleMessage,imageForChapter}
    = useAppearanceState(state => state, shallowEqual);
  const catalog = useBookCatalogStore();
  const books = useBookCatalogState(catalog, state => state.library.books);
  const pickerBook = books.find(book => book.id===pickerBookId) ?? books[0];
  const pickerBackground = imageForChapter(pickerBookId,pickerChapter);
  const openSettingsPage = useProfileNavigationState(state => state.openSettingsPage);
  const localChapter = (title:string) => localizeChapter(title, appLanguage, t);
  return <ScrollView {...settingsScrollProps('chapter-images')} contentContainerStyle={styles.settingsContent}>
          <View><Text style={styles.preferenceLabel}>{appLanguage==='hi'?'पुस्तक':'Book'}</Text><Text style={[styles.settingsMenuTitle,{marginTop:8}]}>{t(pickerBook.title)}</Text><Text style={styles.imageHelp}>{appLanguage==='hi'?'हर पुस्तक और अध्याय का चुनाव अलग से सहेजा जाता है।':'Choices are saved separately for each book and chapter.'}</Text>
            {imagePickerReturn==='reading' && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:12}}>{books.map(book => <Pressable key={book.id} accessibilityRole="radio" accessibilityState={{checked:pickerBookId===book.id}} onPress={() => {setPickerBookId(book.id);setPickerChapter(book.chapters[0]?.number ?? 1);setShuffleMessage('');}} style={[styles.language,pickerBookId===book.id && styles.selectedOption]}><Text style={[styles.languageText,pickerBookId===book.id && styles.selectedText]}>{t(book.title)}</Text></Pressable>)}</ScrollView>}
          </View>
          <Pressable accessibilityRole="button" onPress={() => {setChapterSearch('');openSettingsPage('chapter-select');}} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'अध्याय':'Chapter'} {pickerChapter}</Text><Text style={styles.settingsMenuDescription}>{localChapter(pickerBook.chapters.find(chapter => chapter.number===pickerChapter)?.title ?? '')}</Text></View></Pressable>
          {pickerBackground && <View style={styles.imagePreview}><Image source={pickerBackground.source} style={styles.backgroundImage} resizeMode="cover" /></View>}
          <View><Text style={styles.preferenceLabel}>{appLanguage==='hi'?'इस अध्याय के लिए चित्र':'Image for this chapter'}</Text><Text style={styles.imageHelp}>{appLanguage==='hi'?'एक चित्र चुनें या अपने आप चुना गया चित्र उपयोग करें।':'Choose an image or use the automatic assignment.'}</Text></View>
          <Pressable accessibilityRole="radio" accessibilityState={{checked:!chapterOverrides[chapterImageKey(pickerBookId,pickerChapter)]}} onPress={() => updateChapterImage(null)} style={styles.choiceRow}><Text style={styles.paletteName}>{appLanguage==='hi'?'अपने आप चुनें':'Automatic'}</Text>{!chapterOverrides[chapterImageKey(pickerBookId,pickerChapter)] && <Text style={styles.choiceCheck}>✓</Text>}</Pressable>
          <View style={styles.imageGrid}>{bookImages.map((image,i) => {const chosen=chapterOverrides[chapterImageKey(pickerBookId,pickerChapter)]===image.id; return <Pressable key={image.id} accessibilityRole="radio" accessibilityLabel={`${appLanguage==='hi'?'चित्र':'Image'} ${i+1}`} accessibilityState={{checked:chosen}} onPress={() => updateChapterImage(image.id)} style={[styles.imageOption,chosen && styles.imageOptionSelected]}><Image source={image.thumbnail} style={styles.imageThumbnail} resizeMethod="resize"/>{chosen && <View style={styles.imageCheck}><Text style={styles.imageCheckText}>✓</Text></View>}</Pressable>;})}</View>
          <View><Pressable accessibilityRole="button" onPress={() => shuffleChapterImages(pickerBook,pickerChapter)} style={({pressed}) => [styles.button,{alignSelf:'flex-start',borderWidth:1,borderColor:colors.line,backgroundColor:pressed ? colors.line : 'transparent'}]}><Text style={{color:colors.accent,fontWeight:'600'}}>{appLanguage==='hi'?'इस पुस्तक के चित्र बदलें':'Shuffle this book’s images'}</Text></Pressable><Text style={styles.imageHelp}>{appLanguage==='hi'?'इस पुस्तक के सभी अध्यायों के चित्र फिर से चुने जाएँगे, जिनमें आपके चुने चित्र भी शामिल हैं।':'Reshuffles all chapters in this book, including your chosen images.'}</Text>{!!shuffleMessage && <Text accessibilityLiveRegion="polite" style={{color:colors.accent,fontSize:14,fontWeight:'600',marginTop:10}}>{shuffleMessage}</Text>}</View>
        </ScrollView>;
}

function ProfileReadingPage({presentation:{colors,styles,appLanguage,t,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  const {defaultImmersive,chooseDefaultImmersive,fontSize,chooseFontSize,background,chooseBackground,imageTone,imageBlur,
    imageFilters,chooseImageTone,setImageBlur,commitImageBlur,bookImages,selectedImages,toggleImage,addingImages,addImages,imageForChapter}
    = useAppearanceState(state => state, shallowEqual);
  const colorTheme = useTabState(state => state.colorTheme);
  const openChapterImages = useChapterImageNavigationState(state => state.openChapterImages);
  const session = useBooksSession();
  const {bookId,position} = useStoreSelector(session, ({bookId,position,previewPosition}) =>
    ({bookId,position:previewPosition ?? position}), shallowEqual);
  const catalog = useBookCatalogStore();
  const books = useBookCatalogState(catalog, state => state.library.books);
  const activeBook = books.find(book => book.id===bookId) ?? books[0];
  const currentBackground = imageForChapter(activeBook.id,activeBook.passages.at(position)?.chapter ?? 1);
  return <ScrollView {...settingsScrollProps('reading')} contentContainerStyle={styles.settingsContent}>
          <View style={styles.settingsListRow}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'डिफ़ॉल्ट रूप से पूरी स्क्रीन':'Full screen by default'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'पुस्तक खोलते समय नियंत्रण छिपाएँ। पढ़ते समय पिंच करके उन्हें फिर दिखा सकते हैं।':'Hide controls when you open a book. Pinch inward while reading to show them.'}</Text></View><Switch accessibilityLabel={appLanguage==='hi'?'डिफ़ॉल्ट रूप से पूरी स्क्रीन':'Full screen by default'} value={defaultImmersive} onValueChange={chooseDefaultImmersive} trackColor={{true:colors.accent}}/></View>
          <View style={[styles.preferenceGroup,styles.readingGroup]}><View><Text accessibilityRole="header" style={styles.readingHeading}>{t("Text size")}</Text><Text style={styles.imageHelp}>{t("Choose a comfortable size for reading.")}</Text></View><View style={styles.sizeOptions}>
            {fontSizes.map((size,i) => <Pressable key={size} accessibilityRole="button" accessibilityLabel={`${[t("Small"),t("Default"),t("Large")][i]} ${appLanguage==='hi'?'अक्षर':'text'}`} accessibilityState={{selected:fontSize===size}} onPress={() => chooseFontSize(size)} style={[styles.sizeOption,fontSize===size && styles.selectedOption]}><Text style={[styles.sizeSample,{fontSize:18+i*4},fontSize===size && styles.selectedText]}>Aa</Text><Text style={[styles.optionLabel,fontSize===size && styles.selectedText]}>{[t("Small"),t("Default"),t("Large")][i]}</Text></Pressable>)}
          </View></View>
          <View style={[styles.preferenceGroup,styles.readingGroup]}><View><Text accessibilityRole="header" style={styles.readingHeading}>{t("Reading background")}</Text><Text style={styles.imageHelp}>{t("Choose what appears behind the text.")}</Text></View>
            <View>
              <Pressable accessibilityRole="radio" accessibilityLabel={t("No image")} accessibilityState={{checked:background!=='images'}} aria-checked={background!=='images'} onPress={() => chooseBackground(colorTheme)} style={[styles.choiceRow,styles.readingChoiceRow]}><View style={styles.settingsMenuText}><Text style={styles.readingOptionTitle}>{t("No image")}</Text><Text style={styles.settingsMenuDescription}>{t("Use your app background color.")}</Text></View>{background !== 'images' && <Text style={styles.choiceCheck}>✓</Text>}</Pressable>
              <Pressable accessibilityRole="radio" accessibilityLabel={t("With images")} accessibilityState={{checked:background==='images'}} aria-checked={background==='images'} onPress={() => chooseBackground('images')} style={[styles.choiceRow,styles.readingChoiceRow]}><View style={styles.settingsMenuText}><Text style={styles.readingOptionTitle}>{t("With images")}</Text><Text style={styles.settingsMenuDescription}>{t("Show an image behind each chapter.")}</Text></View>{background === 'images' && <Text style={styles.choiceCheck}>✓</Text>}</Pressable>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => openChapterImages('reading')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'अध्याय के चित्र':'Chapter images'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'हर अध्याय के लिए चुनें या चित्र बदलें।':'Choose an image for a chapter or shuffle them.'}</Text></View></Pressable>
          {background === 'images' && <View style={[styles.preferenceGroup,styles.readingGroup]}>
            <View><Text accessibilityRole="header" style={styles.readingHeading}>{t("Image style")}</Text><Text style={styles.imageHelp}>{t("Choose the look of your reading background.")}</Text></View>
            <View style={styles.imagePreview} accessible accessibilityLabel={`${appLanguage==='hi'?'पृष्ठभूमि की झलक':'Background preview'}, ${imageTone === 'color' ? t("Color") : t("Black and white")}, ${t("Blur")} ${imageBlur} / 8`}>
              <View pointerEvents="none" style={styles.fixedBackground}><FilterImage source={currentBackground?.source} style={styles.backgroundImage} resizeMode="cover" filters={imageFilters}/><View style={styles.backgroundScrim}/></View>
              <Text style={styles.imagePreviewText}>{t("A moment to read.")}</Text>
            </View>
            <View>
              {([['color',t("Color")],['monochrome',t("Black and white")]] as const).map(([value,label]) => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:imageTone===value}} aria-checked={imageTone===value} onPress={() => chooseImageTone(value)} style={[styles.choiceRow,styles.readingChoiceRow]}><Text style={styles.readingOptionTitle}>{label}</Text>{imageTone===value && <Text style={styles.choiceCheck}>✓</Text>}</Pressable>)}
            </View>
            <View><View style={styles.blurHeading}><Text accessibilityRole="header" style={styles.readingHeading}>{t("Blur")}</Text><Text style={styles.imageHelp}>{imageBlur === 0 ? t("None") : `${imageBlur} / 8`}</Text></View><Text style={styles.imageHelp}>{t("Soften the image behind the text.")}</Text>
              <Slider accessibilityLabel={t("Background blur")} accessibilityValue={{min:0,max:8,now:imageBlur,text:imageBlur === 0 ? t("No blur") : `${appLanguage === 'hi' ? 'धुंधलापन' : 'Blur level'} ${imageBlur} / 8`}} minimumValue={0} maximumValue={8} step={1} value={imageBlur} onValueChange={setImageBlur} onSlidingComplete={commitImageBlur} minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.line} thumbTintColor={colors.accent} tapToSeek style={styles.blurSlider}/>
              <View style={styles.blurLabels}><Text style={styles.optionLabel}>{t("None")}</Text><Text style={styles.optionLabel}>{t("More")}</Text></View>
            </View>
          </View>}
          {background === 'images' && <View style={[styles.preferenceGroup,styles.readingGroup]}>
            <View><Text accessibilityRole="header" style={styles.readingHeading}>{t("Chapter images")}</Text><Text style={styles.imageHelp}>{appLanguage==='hi'?'सभी पुस्तकों में अपने आप चुनने के लिए चित्र।':'Images used for automatic selection across all books.'}</Text></View>
            <View style={styles.imageGrid}>{bookImages.map((image, i) => <Pressable key={image.id} accessibilityRole="checkbox" accessibilityLabel={`${appLanguage === 'hi' ? 'पृष्ठभूमि चित्र' : 'Background image'} ${i + 1}`} accessibilityState={{checked:selectedImages.includes(image.id)}} aria-checked={selectedImages.includes(image.id)} onPress={() => toggleImage(image.id)} style={[styles.imageOption,selectedImages.includes(image.id) && styles.imageOptionSelected]}><Image source={image.thumbnail} style={styles.imageThumbnail} resizeMethod="resize"/>{selectedImages.includes(image.id) && <View style={styles.imageCheck}><Text style={styles.imageCheckText}>✓</Text></View>}</Pressable>)}</View>
            <Pressable accessibilityRole="button" accessibilityState={{busy:addingImages}} disabled={addingImages} onPress={() => void addImages()} style={styles.addImages}><Text style={styles.addImagesText}>{addingImages ? t("Adding images…") : t("+ Add your images")}</Text></Pressable>
          </View>}
        </ScrollView>;
}

function ProfileAppearancePage({presentation:{styles,appLanguage,t,settingsScrollProps}}: {presentation: ProfilePresentation}) {
  const colorTheme = useTabState(state => state.colorTheme);
  const chooseTheme = useAppearanceState(state => state.chooseTheme);
  return <ScrollView {...settingsScrollProps('appearance')} contentContainerStyle={styles.settingsContent}>
          <View style={styles.preferenceGroup}>
            <View><Text style={styles.preferenceLabel}>{t("Color palette")}</Text><Text style={styles.imageHelp}>{t("Choose a coordinated set of colors for the app.")}</Text></View>
            <View>{backgrounds.map(value => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${t(backgroundLabels[value])} ${appLanguage === 'hi' ? 'रंग योजना' : 'palette'}`} accessibilityState={{checked:colorTheme===value}} aria-checked={colorTheme===value} onPress={() => chooseTheme(value)} style={styles.choiceRow}>
              <Text style={styles.paletteName}>{t(backgroundLabels[value])}</Text><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.paletteSwatches}><View style={[styles.paletteSwatch,{backgroundColor:palettes[value].accent}]}/><View style={[styles.paletteSwatch,{backgroundColor:palettes[value].paper}]}/><View style={[styles.paletteSwatch,{backgroundColor:palettes[value].white}]}/></View><Text style={styles.choiceCheck} accessible={false}>{colorTheme===value ? '✓' : ''}</Text>
            </Pressable>)}</View>
          </View>
          <View style={styles.preferenceGroup}><Text style={styles.preferenceLabel}>{t("How the colors are used")}</Text><View style={styles.colorHints}>
            <Text style={styles.colorHint}><Text style={styles.colorHintStrong}>{t("Primary")}</Text> {t("· Buttons, icons and highlights.")}</Text>
            <Text style={styles.colorHint}><Text style={styles.colorHintStrong}>{t("Secondary")}</Text> {t("· The main app and reading background.")}</Text>
            <Text style={styles.colorHint}><Text style={styles.colorHintStrong}>{t("Tertiary")}</Text> {t("· Menus, controls and other surfaces.")}</Text>
          </View></View>
        </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({

  loading:{flex:1,justifyContent:'center',backgroundColor:colors.paper},
  downloadBanner:{minHeight:48,flexDirection:"row",alignItems:"center",paddingHorizontal:20,gap:12,backgroundColor:colors.white},
  downloadBannerText:{flex:1,color:colors.ink,fontSize:14},
  downloadCancel:{color:colors.accent,fontSize:14,fontWeight:"600"},
  language:{paddingVertical:10,paddingHorizontal:14,backgroundColor:colors.white,borderRadius:24},
  languageText:{fontWeight:'600',color:colors.ink},
  playbackStatus:{minHeight:30,alignItems:"center",justifyContent:"center",paddingBottom:6},
  readerMenuOverlay:{position:"absolute",top:0,right:0,bottom:0,left:0,justifyContent:"flex-end",zIndex:10},
  readerMenuBackdrop:{position:"absolute",top:0,right:0,bottom:0,left:0},
  readerMenuTitle:{fontFamily:"serif",fontSize:22,color:colors.ink,marginBottom:8},
  readerMenuItem:{flex:1,fontSize:16,fontWeight:"600",color:colors.ink},
  settingsScreen:{flex:1,backgroundColor:colors.paper},
  settingsNavigationHeader:{minHeight:64,flexDirection:'row',alignItems:'center',paddingHorizontal:16,borderBottomWidth:1,borderColor:colors.line},
  settingsBackButton:{width:44,height:48,alignItems:'center',justifyContent:'center',marginRight:8},
  settingsNavigationTitle:{flex:1,fontSize:20,fontWeight:'600',color:colors.ink},
  settingsList:{paddingHorizontal:24,paddingTop:16,paddingBottom:32},
  settingsListRow:{minHeight:80,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:18,borderBottomWidth:1,borderColor:colors.line},
  choiceRow:{minHeight:68,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:14,borderBottomWidth:1,borderColor:colors.line},
  choiceCheck:{fontSize:20,fontWeight:'600',color:colors.accent,minWidth:24,textAlign:'center'},
  paletteName:{flex:1,fontSize:16,color:colors.ink},
  paletteSwatches:{flexDirection:'row',gap:6},
  paletteSwatch:{width:24,height:24,borderRadius:12,borderWidth:1,borderColor:colors.line},
  colorHints:{gap:10},
  colorHint:{fontSize:14,lineHeight:21,color:colors.muted},
  colorHintStrong:{fontWeight:'600',color:colors.ink},
  backIcon:{fontSize:32,color:colors.ink,lineHeight:36},
  settingsMenuText:{flex:1,gap:6},
  settingsMenuTitle:{fontSize:16,fontWeight:'600',color:colors.ink},
  settingsMenuDescription:{fontSize:14,color:colors.muted},
  settingsChevron:{fontSize:28,color:colors.muted},
  settingsContent:{gap:32,padding:24},
  preferenceGroup:{gap:16},
  readingGroup:{gap:12},
  readingHeading:{fontSize:17,lineHeight:24,fontWeight:'600',color:colors.ink},
  readingOptionTitle:{fontSize:16,lineHeight:24,fontWeight:'400',color:colors.ink},
  readingChoiceRow:{paddingLeft:8},
  preferenceLabel:{fontSize:14,fontWeight:'600',color:colors.ink},
  sizeOptions:{flexDirection:'row',gap:8},
  sizeOption:{flex:1,minHeight:88,borderRadius:12,backgroundColor:colors.paper,padding:12,alignItems:'center',justifyContent:'center',gap:8},
  selectedOption:{backgroundColor:colors.accent},
  selectedText:{color:colors.onAccent,fontWeight:'600'},
  sizeSample:{color:colors.ink},
  optionLabel:{fontSize:13,color:colors.muted},
  imagePreview:{height:136,borderRadius:14,overflow:'hidden',justifyContent:'center',alignItems:'center',backgroundColor:'#181818'},
  imagePreviewText:{fontFamily:'serif',fontSize:20,color:'#fff'},
  blurHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  blurSlider:{width:'100%',height:44,marginTop:8},
  blurLabels:{flexDirection:'row',justifyContent:'space-between'},
  imageHelp:{fontSize:13,lineHeight:20,color:colors.muted,marginTop:6},
  imageGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},
  imageOption:{width:72,height:92,borderRadius:12,overflow:'hidden',borderWidth:2,borderColor:'transparent'},
  imageOptionSelected:{borderColor:colors.accent},
  imageThumbnail:{width:'100%',height:'100%'},
  imageCheck:{position:'absolute',right:4,top:4,width:22,height:22,borderRadius:11,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center'},
  imageCheckText:{color:colors.onAccent,fontSize:14,fontWeight:'700'},
  addImages:{alignSelf:'flex-start',paddingVertical:10,paddingHorizontal:16,borderRadius:20,backgroundColor:colors.white},
  addImagesText:{color:colors.accent,fontWeight:'600'},
  main:{flex:1},
  fixedBackground:{position:'absolute',top:0,right:0,bottom:0,left:0,overflow:'hidden',backgroundColor:'#181818'},
  backgroundImage:{width:'100%',height:'100%'},
  filteredBackgroundImage:{position:'absolute',width:'100%',height:'100%'},
  backgroundScrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(0,0,0,0.64)'},
  transparentPage:{backgroundColor:'transparent'},
  imagePassage:{color:'#ffffff'},
  imageReference:{color:'#ffffff'},
  page:{backgroundColor:colors.paper,paddingHorizontal:28,paddingTop:24,paddingBottom:24},
  passage:{fontSize:26,lineHeight:39,color:colors.ink,fontFamily:'serif',textAlign:'center'},
  selectionTools:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginTop:24},
  selectionButton:{paddingHorizontal:14,paddingVertical:10,borderRadius:20,backgroundColor:colors.white},
  selectionButtonText:{fontSize:14,fontWeight:'600',color:colors.accent},
  selectionHint:{fontSize:12,color:colors.muted,flexBasis:'100%',marginTop:2},
  reference:{fontSize:14,color:colors.muted},
  pageBottom:{flexDirection:'row',alignItems:'center',justifyContent:'center',marginTop:16},
  actions:{flexDirection:'row',gap:16},
  hiddenActions:{opacity:0},
  action:{width:44,height:44,borderRadius:22,backgroundColor:colors.white,alignItems:'center',justifyContent:'center'},
  arrow:{fontSize:22,color:colors.muted},
  sheet:{backgroundColor:colors.white,borderTopLeftRadius:24,borderTopRightRadius:24,padding:24},
  button:{paddingVertical:12,paddingHorizontal:18,borderRadius:20},
});
