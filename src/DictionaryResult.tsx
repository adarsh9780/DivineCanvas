import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useAppLanguage } from './AppLanguage';
import type { ReadingLanguage } from './book';
import type { DictionaryMeaning } from './dictionaryTerms';
import type { Palette } from './readingAppearance';

export type DictionaryResultState = {
  dictionaryWord: string | null;
  dictionaryLanguage: ReadingLanguage;
  dictionaryStatus: 'prompt' | 'loading' | 'results' | 'error' | 'unsupported';
  dictionaryError: string;
  dictionaryDownload: number | null;
  meanings: DictionaryMeaning[];
  downloadLabel: string;
  onDownload(): void;
};

export function DictionaryResult({colors, onClose, dictionaryWord, dictionaryLanguage, dictionaryStatus,
  dictionaryError, dictionaryDownload, meanings, downloadLabel, onDownload}: DictionaryResultState & {colors:Palette;onClose():void}) {
  const {t} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView style={{flex:1,backgroundColor:colors.white}} contentContainerStyle={styles.dictionaryContent} contentInsetAdjustmentBehavior="never">
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Text accessibilityRole="header" style={{flex:1,fontSize:24,fontWeight:'600',color:colors.ink}}>{dictionaryWord}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("Close dictionary")} onPress={onClose} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><SymbolView name={{ios:'xmark',android:'close',web:'close'}} size={20} tintColor={colors.ink}/></Pressable></View>
          {dictionaryStatus === 'prompt' && <><Text style={styles.dictionaryBody}>{t("Download the English dictionary once to look up words offline.")}</Text><Text style={styles.dictionaryMeta}>{downloadLabel}</Text><Pressable accessibilityRole="button" onPress={onDownload} style={[styles.button,styles.buttonPrimary,styles.doneButton]}><Text style={styles.selectedText}>{t("Download dictionary")}</Text></Pressable></>}
          {dictionaryStatus === 'loading' && <View style={styles.dictionaryLoading}><ActivityIndicator color={colors.accent}/><Text style={styles.dictionaryBody}>{dictionaryDownload !== null ? `${t("Downloading dictionary ·")} ${Math.round(dictionaryDownload*100)}%` : t("Looking up word…")}</Text></View>}
          {dictionaryStatus === 'unsupported' && <Text style={styles.dictionaryBody}>{Platform.OS === 'web' ? t("Dictionary lookup is available in the mobile app.") : dictionaryLanguage === 'hi' ? t("Hindi dictionary lookup is not available yet.") : t("Sanskrit dictionary lookup is not available yet.")}</Text>}
          {dictionaryStatus === 'error' && <><Text style={styles.dictionaryBody}>{dictionaryError}</Text><Pressable accessibilityRole="button" onPress={onDownload} style={[styles.button,styles.buttonPrimary,styles.doneButton]}><Text style={styles.selectedText}>{t("Try again")}</Text></Pressable></>}
          {dictionaryStatus === 'results' && (meanings.length ? meanings.map(group => <View key={group.partOfSpeech} style={styles.dictionaryGroup}><Text style={styles.preferenceLabel}>{group.partOfSpeech}</Text>{group.definitions.map((definition, i) => <Text key={i} style={styles.dictionaryBody}>{i + 1}. {definition}</Text>)}</View>) : <Text style={styles.dictionaryBody}>{t("No definition found for this word.")}</Text>)}
      </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  dictionaryContent:{flexGrow:1,gap:20,paddingHorizontal:24,paddingTop:24,paddingBottom:32},
  dictionaryLoading:{flexDirection:'row',alignItems:'center',gap:12},
  dictionaryGroup:{gap:10},
  dictionaryBody:{fontSize:16,lineHeight:24,color:colors.ink},
  dictionaryMeta:{fontSize:13,lineHeight:20,color:colors.muted},
  button:{paddingVertical:12,paddingHorizontal:18,borderRadius:20},
  buttonPrimary:{backgroundColor:colors.accent},
  doneButton:{alignItems:'center'},
  selectedText:{color:colors.onAccent,fontWeight:'600'},
  preferenceLabel:{fontSize:14,fontWeight:'600',color:colors.ink},
});
