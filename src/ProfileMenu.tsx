import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import type { SettingsPage } from './profileNavigation';
import type { Palette } from './readingAppearance';

type Props = {
  colors: Palette;
  appLanguage: string;
  t(text: string): string;
  profileCard: ReactNode;
  scrollProps: ScrollViewProps;
  settingsIcon(page: 'language' | 'reading' | 'appearance' | 'playback' | 'music' | 'dictionary' | 'downloads' | 'privacy' | 'walkthroughs' | 'credits'): ReactNode;
  openSettingsPage(page: Exclude<SettingsPage, 'menu'>): void;
};

export function ProfileMenu({colors, appLanguage, t, profileCard, scrollProps, settingsIcon, openSettingsPage}: Props) {
  const styles = createStyles(colors);
  const profileGroupStyle = {paddingHorizontal:12,borderRadius:16,backgroundColor:colors.white,borderColor:colors.line,borderWidth:StyleSheet.hairlineWidth};
  return <ScrollView {...scrollProps} contentContainerStyle={styles.settingsList}>
          <View style={{gap:12}}>
            {profileCard}
            <View style={profileGroupStyle}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("App language")} onPress={() => openSettingsPage('language')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('language')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("App language")}</Text><Text style={styles.settingsMenuDescription}>{t("Choose the language used in menus and settings.")}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Reading customisation")} onPress={() => openSettingsPage('reading')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('reading')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Reading customisation")}</Text><Text style={styles.settingsMenuDescription}>{t("Adjust text size and reading background.")}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("App appearance")} onPress={() => openSettingsPage('appearance')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('appearance')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("App appearance")}</Text><Text style={styles.settingsMenuDescription}>{t("Choose the colors used throughout the app.")}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Reading playback")} onPress={() => openSettingsPage('playback')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('playback')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Reading playback")}</Text><Text style={styles.settingsMenuDescription}>{t("Manage read aloud and auto-scroll.")}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Music")} onPress={() => openSettingsPage('music')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('music')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Music")}</Text><Text style={styles.settingsMenuDescription}>{t("Control background music and volume.")}</Text></View>
              </Pressable>
            </View>
            <View style={profileGroupStyle}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Dictionary")} onPress={() => openSettingsPage('dictionary')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('dictionary')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Dictionary")}</Text><Text style={styles.settingsMenuDescription}>{t("Manage offline definitions and source information.")}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Downloaded resources")} onPress={() => openSettingsPage('downloads')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('downloads')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Downloaded resources")}</Text><Text style={styles.settingsMenuDescription}>{(appLanguage==='hi'?'ऑफ़लाइन किताबें, संगीत, आवाज़ मॉडल और शब्दकोश प्रबंधित करें।':'Manage offline books, music, voice models, and the dictionary.')}</Text></View>
              </Pressable>
            </View>
            <View style={profileGroupStyle}>
              <Pressable accessibilityRole="button" accessibilityLabel={appLanguage === 'hi' ? 'गोपनीयता' : 'Privacy'} onPress={() => openSettingsPage('privacy')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('privacy')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage === 'hi' ? 'गोपनीयता' : 'Privacy'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage === 'hi' ? 'आपका डेटा, डाउनलोड और संपर्क जानकारी।' : 'Your data, downloads and contact information.'}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => openSettingsPage('walkthroughs')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>{settingsIcon('walkthroughs')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'परिचय':'Walkthroughs'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'पढ़ने और प्रश्नावली के परिचय फिर से देखें।':'Manage guides for reading and Prashnavali.'}</Text></View></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("Credits")} onPress={() => openSettingsPage('credits')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}>
                {settingsIcon('credits')}<View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{t("Credits")}</Text><Text style={styles.settingsMenuDescription}>{t("Books, music, voice and other sources.")}</Text></View>
              </Pressable>
            </View>
          </View>
        </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  settingsList:{paddingHorizontal:24,paddingTop:16,paddingBottom:32},
  settingsListRow:{minHeight:80,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:18,borderBottomWidth:1,borderColor:colors.line},
  settingsMenuDescription:{fontSize:14,color:colors.muted},
  settingsMenuText:{flex:1,gap:6},
  settingsMenuTitle:{fontSize:16,fontWeight:'600',color:colors.ink},
});
