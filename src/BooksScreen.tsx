import { MusicControl } from './MusicControl';
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Svg, { Circle, Path } from 'react-native-svg';
import { books as builtInBooks, type Book } from './book';
import type { BookEdition } from './bookCatalog';
import { downloadProgressLabel } from './downloadProgress';
import type { Palette } from './readingAppearance';
import { SectionHeader } from './SectionHeader';

export type BooksScreenProps = {
  books: Book[];
  colors: Palette;
  appLanguage: string;
  t(text: string): string;
  localChapter(title: string): string;
  syncBanner: ReactNode;
  checkingBooks: boolean;
  bookCheckStatus: 'current' | 'failed' | 'available' | null;
  checkBookCatalog(manual: boolean): Promise<void>;
  lastByBook: Record<string, string>;
  installedBooks: Record<string, BookEdition>;
  availableEdition(id: string): BookEdition | undefined;
  isBundledEdition(edition: BookEdition): boolean;
  bookDownload: {id: string; progress: number} | null;
  openBook(book: Book): void;
  openBookInfo(book: Book): void;
  showBookUpdate(book: Book, edition: BookEdition): void;
  installBook(book: Book): Promise<void>;
  cancelDownload(): void;
};

export function BooksScreen({
  books, colors, appLanguage, t, localChapter, syncBanner, checkingBooks, bookCheckStatus,
  checkBookCatalog, lastByBook, installedBooks, availableEdition, isBundledEdition, bookDownload,
  openBook, openBookInfo, showBookUpdate, installBook, cancelDownload,
}: BooksScreenProps) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  return <><SectionHeader title={t('Books')} colors={colors} action={<MusicControl color={colors.ink}/>}/><View style={styles.section}>
        <FlatList data={books} ListHeaderComponent={<>{syncBanner}{Platform.OS !== 'web' && <View style={{paddingBottom:8}}>
          <Pressable accessibilityRole="button" accessibilityState={{busy:checkingBooks}} disabled={checkingBooks} onPress={() => void checkBookCatalog(true)} style={{minHeight:44,justifyContent:'center',alignSelf:'flex-start'}}>
            <Text style={[styles.downloadCancel, checkingBooks && {color:colors.muted}]}>{checkingBooks ? (appLanguage==='hi'?'जाँच हो रही है…':'Checking for updates…') : (appLanguage==='hi'?'किताबों के अपडेट देखें':'Check for book updates')}</Text>
          </Pressable>
          {!!bookCheckStatus && <Text accessibilityLiveRegion="polite" style={styles.bookDetail}>{bookCheckStatus==='failed' ? (appLanguage==='hi'?'जाँच नहीं हो सकी। फिर प्रयास करें।':'Couldn’t check. Try again when online.') : bookCheckStatus==='available' ? (appLanguage==='hi'?'नई किताबें या संस्करण उपलब्ध हैं।':'New books or editions are available below.') : (appLanguage==='hi'?'कोई नया अपडेट नहीं है।':'No new book updates.')}</Text>}
        </View>}</>} keyExtractor={book => book.id} renderItem={({item}) => {
          const last = item.passages.at(item.passages.indexOfId(lastByBook[item.id]));
          const installed = !!installedBooks[item.id];
          const latest = availableEdition(item.id);
          const currentEdition = installedBooks[item.id];
          const update = currentEdition && latest && (latest.version > currentEdition.version ||
            (latest.version === currentEdition.version && latest.sha256 !== currentEdition.sha256 &&
              isBundledEdition(latest))) ? latest : undefined;
          const newBook = !builtInBooks.some(book => book.id === item.id) && !installed;
          const downloading = bookDownload?.id === item.id;
          const progress = downloading ? Math.round(bookDownload.progress*100) : 0;
          return <View style={styles.bookRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t(item.title)} ${installed ? (appLanguage==='hi' ? 'खोलें' : 'open') : (appLanguage==='hi' ? 'डाउनलोड करें' : 'download')}`} onPress={() => newBook && latest ? showBookUpdate(item, latest) : openBook(item)} onLongPress={() => openBookInfo(item)} style={{flexDirection:'row',alignItems:'center',gap:18,flex:1}}>
              <View style={{width:76,height:114,borderRadius:5,overflow:'hidden'}}>
                {item.cover ? <Image source={item.cover} style={styles.bookCover} resizeMode="cover" blurRadius={installed ? 0 : 3} accessibilityIgnoresInvertColors accessible={false}/> : <View style={[styles.bookCover,{alignItems:'center',justifyContent:'center'}]}><SymbolView name={{ios:'book',android:'menu_book',web:'menu_book'}} size={29} tintColor={colors.muted}/></View>}
                {downloading && <View accessibilityRole="progressbar" accessibilityLabel={`${t(item.title)} ${appLanguage==='hi'?'डाउनलोड हो रही है':'downloading'}`} accessibilityValue={{min:0,max:100,now:progress}} style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(0,0,0,0.48)',alignItems:'center',justifyContent:'center'}}>{progress===0 || bookDownload.progress>=1 ? <ActivityIndicator color="#fff"/> : <Text style={{color:'#fff',fontSize:17,fontWeight:'700'}}>{downloadProgressLabel(bookDownload.progress,appLanguage==='hi')}</Text>}<View style={{width:48,height:3,backgroundColor:'rgba(255,255,255,0.4)',marginTop:8,borderRadius:2}}><View style={{width:`${progress}%`,height:3,backgroundColor:'#fff',borderRadius:2}}/></View></View>}
              </View>
              <View style={{flex:1}}><Text style={styles.bookTitle}>{t(item.title)}</Text><Text style={styles.bookDetail}>{!installed ? `${((latest?.bytes ?? 0)/1000000).toFixed(1)} MB · ${(latest?.languages ?? item.languages).map(lang => t(lang==='hi'?'Hindi':lang==='sa'?'Sanskrit':'English')).join(', ')}` : last ? `${appLanguage==='hi'?'जारी रखें':'Continue'} · ${localChapter(last.chapterTitle)}` : `${item.chapters.length} ${appLanguage==='hi'?'अध्याय':'chapters'}`}</Text>{newBook && <Text style={styles.bookDetail}>{appLanguage==='hi'?'नई किताब':'New book'}</Text>}</View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t(item.title)} ${appLanguage==='hi'?'की जानकारी':'information'}`} onPress={() => openBookInfo(item)} style={{width:44,height:48,alignItems:'center',justifyContent:'center'}}><Svg width={24} height={24} viewBox="0 0 24 24" fill={colors.muted}><Circle cx={5} cy={12} r={1.8}/><Circle cx={12} cy={12} r={1.8}/><Circle cx={19} cy={12} r={1.8}/></Svg></Pressable>
            {downloading ? <Pressable accessibilityRole="button" onPress={cancelDownload} style={{minHeight:44,justifyContent:'center'}}><Text style={styles.downloadCancel}>{t('Cancel')}</Text></Pressable>
              : update ? <Pressable accessibilityRole="button" onPress={() => showBookUpdate(item, update)} style={{minHeight:44,justifyContent:'center'}}><Text style={styles.downloadCancel}>{appLanguage==='hi'?'अपडेट':'Update'}</Text></Pressable>
              : !installed ? <Pressable accessibilityRole="button" accessibilityLabel={`${t(item.title)} ${appLanguage==='hi'?'डाउनलोड करें':'download'}`} accessibilityState={{busy:downloading}} onPress={() => {if (newBook && latest) showBookUpdate(item, latest); else void installBook(item);}} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d="M12 3v12m-5-5 5 5 5-5M5 19h14"/></Svg></Pressable> : <Pressable accessibilityRole="button" accessibilityLabel={`${t(item.title)} ${appLanguage==='hi'?'खोलें':'open'}`} onPress={() => openBook(item)} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Text accessible={false} style={styles.arrow}>›</Text></Pressable>}
          </View>;
        }}/>
      </View></>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  section:{flex:1,paddingHorizontal:28,paddingTop:12},
  downloadCancel:{color:colors.accent,fontSize:14,fontWeight:"600"},
  bookDetail:{fontSize:13,lineHeight:20,color:colors.muted,marginTop:6},
  bookRow:{minHeight:148,paddingVertical:16,borderBottomWidth:1,borderColor:colors.line,flexDirection:"row",alignItems:"center",gap:18},
  bookCover:{width:76,height:114,borderRadius:5,backgroundColor:colors.line},
  bookTitle:{fontSize:19,lineHeight:26,color:colors.ink,fontFamily:"serif"},
  arrow:{fontSize:22,color:colors.muted},
});
