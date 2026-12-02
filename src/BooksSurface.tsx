import { createContext, useContext, type PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAppLanguage } from './AppLanguage';
import { useDictionary, useDictionaryState } from './DictionaryState';
import { downloadProgressLabel } from './downloadProgress';
import { palettes } from './readingAppearance';
import { useTabState } from './TabState';

export const VoiceDownloadNoticeContext = createContext<{progress: number | null; cancel():void} | null>(null);

export function BooksSurface({children, immersive = false, focused, touchHandlers}: PropsWithChildren<{
  immersive?: boolean;
  focused: boolean;
  touchHandlers?: ViewProps;
}>) {
  const {appLanguage, t} = useAppLanguage();
  const colors = palettes[useTabState(state => state.colorTheme)];
  const voice = useContext(VoiceDownloadNoticeContext);
  const dictionary = useDictionary();
  const progress = useDictionaryState(dictionary, state => state.lookup ? null : state.progress);
  return <SafeAreaView style={{flex:1, backgroundColor:colors.paper}} edges={touchHandlers ? ['left','right'] : undefined} {...touchHandlers}>
    {focused && <StatusBar animated hidden={immersive} style={colors.dark ? 'light' : 'dark'}/>}
    {!immersive && voice && voice.progress !== null && <View accessibilityRole="progressbar" accessibilityLabel={t("Downloading reading voice")}
      accessibilityValue={{min:0,max:100,now:Math.round(voice.progress*100)}} style={[styles.banner,{backgroundColor:colors.white}]}>
      <ActivityIndicator color={colors.accent}/>
      <Text style={[styles.description,{color:colors.ink}]}>{downloadProgressLabel(voice.progress,appLanguage==='hi')}</Text>
      <Pressable accessibilityRole="button" onPress={voice.cancel}><Text style={{color:colors.accent,fontSize:14,fontWeight:'600'}}>{t("Cancel")}</Text></Pressable>
    </View>}
    {!immersive && progress !== null && <View accessibilityRole="progressbar" accessibilityLabel={t("Downloading English dictionary")} style={[styles.banner,{backgroundColor:colors.white}]}>
      <ActivityIndicator color={colors.accent}/>
      <Text style={[styles.description,{color:colors.ink}]}>{t("Downloading dictionary ·")} {Math.round(progress*100)}%</Text>
    </View>}
    {children}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  banner:{minHeight:48,flexDirection:'row',alignItems:'center',paddingHorizontal:20,gap:12},
  description:{flex:1,fontSize:14},
});
