import { Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useAppLanguage } from './AppLanguage';
import { bhaktiSource, isBhaktiBook } from './bhaktiContent';
import { GITA_BOOK_ID, type Book } from './book';
import type { Palette } from './readingAppearance';

export type BookInformationState = {
  bookInfo: Book | null;
  removeLabel?: string;
  busy: boolean;
  onRemove(): void;
};

export function BookInformation({colors, onClose, bookInfo, removeLabel, busy, onRemove}: BookInformationState & {colors:Palette;onClose():void}) {
  const {appLanguage,t} = useAppLanguage();
  const styles = createStyles(colors);
  return <ScrollView contentContainerStyle={{padding:24,gap:16,backgroundColor:colors.white,flexGrow:1}}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Close book information")} onPress={onClose} style={{alignSelf:'flex-end',padding:12}}><SymbolView name={{ios:'xmark',android:'close',web:'close'}} size={20} tintColor={colors.ink}/></Pressable>
        {bookInfo && <><Text accessibilityRole="header" style={styles.bookTitle}>{appLanguage === 'hi' ? `${t(bookInfo.title)} के बारे में` : `About ${bookInfo.title}`}</Text>
          <Text style={styles.bookDetail}>{isBhaktiBook(bookInfo.id) ? t('Traditional prayer with Hindi and English meanings.') : bookInfo.id === GITA_BOOK_ID ? t("Sanskrit with Hindi and English translations by Hansi Gita Bhawan Trust.") : t("Sanskrit and English from the Itihasa corpus. This historic edition was digitised using OCR and may contain errors; some source passages contain multiple verses.")}</Text>
          {!isBhaktiBook(bookInfo.id) && bookInfo.id !== GITA_BOOK_ID && bookInfo.languages.includes('hi') && <Text style={styles.bookDetail}>
            {appLanguage === 'hi' ? 'यह एआई से तैयार हिंदी अनुवाद परीक्षण के लिए है। यदि कोई गलती दिखे, तो पढ़ते समय उसकी रिपोर्ट करें।' : 'This AI-generated Hindi translation is a preview. You can report issues from the reader.'}
          </Text>}
          {bookInfo.id === 'bhakti-lakshmi-chalisa' && <Text style={styles.bookDetail}>Nitya (getnitya.com)</Text>}
          {(!isBhaktiBook(bookInfo.id) || bhaktiSource(bookInfo.id)) && <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(bhaktiSource(bookInfo.id) ?? (bookInfo.id === GITA_BOOK_ID ? 'https://gitabhawan.org.in/gita/research' : 'https://aclanthology.org/2021.wat-1.22/'))} style={styles.button}><Text style={{color:colors.accent}}>{t("View source and credits ↗")}</Text></Pressable>}
          {removeLabel !== undefined && (
            <Pressable accessibilityRole="button"
              accessibilityLabel={`${t("Remove download")} · ${t(bookInfo.title)}`}
              accessibilityState={{disabled:busy}} disabled={busy}
              onPress={onRemove}
              style={({pressed}) => ({minHeight:44,paddingVertical:12,flexDirection:'row',gap:12,alignItems:'center',
                borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.line,opacity:pressed || busy ? 0.55 : 1})}>
              <SymbolView name={{ios:'trash',android:'delete_outline',web:'delete_outline'}} size={19} tintColor={colors.accent}/>
              <Text style={{flex:1,fontSize:15,fontWeight:'600',color:colors.accent}}>{t("Remove download")}</Text>
              <Text style={{fontSize:14,color:colors.muted}}>{removeLabel}</Text>
            </Pressable>
          )}
        </>}
    </ScrollView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  bookTitle:{fontSize:19,lineHeight:26,color:colors.ink,fontFamily:"serif"},
  bookDetail:{fontSize:13,lineHeight:20,color:colors.muted,marginTop:6},
  button:{paddingVertical:12,paddingHorizontal:18,borderRadius:20},
});
