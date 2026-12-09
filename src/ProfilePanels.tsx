import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import { Column, Host, ListItem } from '@expo/ui';
import { accessibilityValue as swiftAccessibilityValue, padding as swiftPadding } from '@expo/ui/swift-ui/modifiers';
import { semantics as composeSemantics } from '@expo/ui/jetpack-compose/modifiers';
import { AccountSettings } from './AccountSettings';
import { accountEnabled } from './accountSession';
import { useAppLanguage } from './AppLanguage';
import type { Palette } from './readingAppearance';

type PanelProps = {colors:Palette; scrollProps:ScrollViewProps};
type AccountPanelProps = PanelProps & Pick<ComponentProps<typeof AccountSettings>, 'onProfileChange' | 'syncEnabled' | 'onSyncChange' | 'onSaved'>;
type WalkthroughPanelProps = PanelProps & {
  walkthroughSaving:boolean;
  resetWalkthrough(kind:'reader'|'prashnavali'):Promise<void>;
};

export function ProfileAccountPanel({colors, scrollProps, onProfileChange, syncEnabled, onSyncChange, onSaved}: AccountPanelProps) {
  const router = useRouter();
  const {appLanguage} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView {...scrollProps} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.settingsList, {flexGrow:1}]}>
          {accountEnabled && <AccountSettings colors={colors} hindi={appLanguage==='hi'} onProfileChange={onProfileChange} syncEnabled={syncEnabled} onSyncChange={onSyncChange} onSaved={onSaved} onSignedIn={() => router.navigate('/')}/>}
        </ScrollView>;
}

export function ProfileWalkthroughPanel({colors, scrollProps, walkthroughSaving, resetWalkthrough}: WalkthroughPanelProps) {
  const {appLanguage} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView {...scrollProps} contentContainerStyle={styles.settingsList}>
          <Text style={styles.imageHelp}>{appLanguage==='hi'?'किसी परिचय को रीसेट करें ताकि वह अगली बार संबंधित अनुभाग खोलने पर दिखाई दे।':'Reset a guide to see it the next time you open its section.'}</Text>
          <Pressable accessibilityRole="button" accessibilityState={{disabled:walkthroughSaving}} disabled={walkthroughSaving} onPress={() => void resetWalkthrough('reader')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'पढ़ने का परिचय रीसेट करें':'Reset reading walkthrough'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'पूरी स्क्रीन पर पढ़ने के लिए पिंच करना सीखें।':'Learn the full-screen reading gestures.'}</Text></View><Text style={styles.settingsChevron}>↻</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{disabled:walkthroughSaving}} disabled={walkthroughSaving} onPress={() => void resetWalkthrough('prashnavali')} style={({pressed}) => [styles.settingsListRow, pressed && {opacity:0.65}]}><View style={styles.settingsMenuText}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'प्रश्नावली का परिचय रीसेट करें':'Reset Prashnavali walkthrough'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'प्रश्नावली का उपयोग करना सीखें।':'Learn how to use the Prashnavali board.'}</Text></View><Text style={styles.settingsChevron}>↻</Text></Pressable>
        </ScrollView>;
}

export function ProfileLanguagePanel({colors, scrollProps}: PanelProps) {
  const {appLanguage, t, setAppLanguage} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView {...scrollProps} contentContainerStyle={styles.settingsList}>
          <Text style={styles.imageHelp}>{t("Choose the language used in menus and settings.")} {appLanguage === 'hi' ? 'पुस्तक के पाठ की भाषा अलग से चुनी जाती है।' : t("The reading language is chosen separately.")}</Text>
          <Host colorScheme={colors.dark ? 'dark' : 'light'} seedColor={colors.accent} matchContents={{vertical:true}} style={{width:'100%',marginTop:8}}><Column spacing={0} style={{width:'100%'}}>{([['en',t("English")],['hi','हिंदी']] as const).map(([value,label]) => <ListItem key={value} onPress={() => void setAppLanguage(value)} trailing={appLanguage===value ? '✓' : undefined} colors={{containerColor:colors.paper,contentColor:colors.ink,trailingContentColor:colors.accent}} modifiers={Platform.OS==='ios' ? [swiftPadding({vertical:16}),swiftAccessibilityValue(appLanguage===value ? (appLanguage==='hi'?'चयनित':'Selected') : '')] : Platform.OS==='android' ? [composeSemantics({contentDescription:`${label}${appLanguage===value ? (appLanguage==='hi'?', चयनित':', selected') : ''}`})] : undefined}>{label}</ListItem>)}</Column></Host>
        </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  settingsList:{paddingHorizontal:16,paddingTop:16,paddingBottom:16},
  imageHelp:{fontSize:13,lineHeight:20,color:colors.muted,marginTop:6},
  settingsListRow:{minHeight:80,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:18,borderBottomWidth:1,borderColor:colors.line},
  settingsMenuText:{flex:1,gap:6},
  settingsMenuTitle:{fontSize:16,fontWeight:'600',color:colors.ink},
  settingsMenuDescription:{fontSize:14,color:colors.muted},
  settingsChevron:{fontSize:28,color:colors.muted},
});
