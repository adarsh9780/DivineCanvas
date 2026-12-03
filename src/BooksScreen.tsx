import { formatUiMessage, translateUiVariant } from './uiTranslations';
import { MusicControl } from './MusicControl';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { books as builtInBooks, type Book } from './book';
import type { BookEdition } from './bookCatalog';
import { downloadProgressLabel } from './downloadProgress';
import type { Palette } from './readingAppearance';
import { SectionHeader } from './SectionHeader';

const GRID_GAP = 12;
const GRID_PADDING = 16;
const MAX_GRID_WIDTH = 520;
const CAPTION_HEIGHT = 68;

export type BooksScreenProps = {
  books: Book[];
  colors: Palette;
  appLanguage: string;
  t(text: string): string;
  localChapter(title: string): string;
  syncBanner: ReactNode;
  checkingBooks: boolean;
  checkBookCatalog(manual: boolean): Promise<'current' | 'failed' | 'available' | null | undefined>;
  lastByBook: Record<string, string>;
  installedBooks: Record<string, BookEdition>;
  availableEdition(id: string): BookEdition | undefined;
  isBundledEdition(edition: BookEdition): boolean;
  bookDownload: {id: string; progress: number} | null;
  openBook(book: Book): void;
  openBookInfo(book: Book): void;
  showBookUpdate(book: Book, edition: BookEdition): void;
  cancelDownload(): void;
};

export function BooksScreen({
  books, colors, appLanguage, t, localChapter, syncBanner, checkingBooks,
  checkBookCatalog, lastByBook, installedBooks, availableEdition, isBundledEdition, bookDownload,
  openBook, openBookInfo, showBookUpdate, cancelDownload,
}: BooksScreenProps) {
  const [viewport, setViewport] = useState({width:0,height:0});
  const {fontScale} = useWindowDimensions();
  const canCheck = Platform.OS !== 'web';
  const gridWidth = Math.min(viewport.width, MAX_GRID_WIDTH);
  const coverWidth = Math.max(0, (gridWidth - 2 * GRID_PADDING - GRID_GAP) / 2);
  const captionHeight = CAPTION_HEIGHT * Math.max(1, fontScale);
  // Size covers for one readable row. A second row can fit on taller screens.
  const availableCoverHeight = viewport.height - 2 * GRID_PADDING - captionHeight;
  const coverHeight = Math.min(coverWidth * 1.45, Math.max(112, availableCoverHeight));

  function updateFor(book: Book, showNew = false) {
    const installed = installedBooks[book.id];
    const latest = availableEdition(book.id);
    if (!latest) return undefined;
    if (!installed) return showNew ? latest : undefined;
    return latest.version > installed.version ||
      (latest.version === installed.version && latest.sha256 !== installed.sha256 && isBundledEdition(latest))
      ? latest : undefined;
  }

  async function refresh(book?: Book) {
    const status = await checkBookCatalog(true);
    if (!status) return;
    if (status === 'failed') {
      Alert.alert(t("Check for book updates"), t("Couldn’t check. Try again when online."));
      return;
    }
    if (book) {
      const edition = updateFor(book, true);
      if (edition) showBookUpdate(book, edition);
      else Alert.alert(t(book.title), t("No new edition is available for this book."));
      return;
    }
    Alert.alert(t("Check for book updates"), status === 'available'
      ? t("New books or editions are available below.") : t("No new book updates."));
  }

  function showOptions(book: Book) {
    const options = [{text:t('About this book'), onPress:() => openBookInfo(book)}];
    if (canCheck && !checkingBooks) options.push({text:t('Check for a new edition'), onPress:() => {void refresh(book);}});
    Alert.alert(t(book.title), undefined, [...options,{text:t('Cancel'),style:'cancel'}], {cancelable:true});
  }

  return <>
    <SectionHeader title={t('Books')} colors={colors} action={<View style={styles.headerActions}>
      {canCheck && <Pressable accessibilityRole="button" accessibilityLabel={t("Check for book updates")}
        accessibilityState={{disabled:checkingBooks,busy:checkingBooks}} disabled={checkingBooks}
        onPress={() => void refresh()} style={styles.headerButton}>
        {checkingBooks ? <ActivityIndicator size="small" color={colors.ink}/> :
          <SymbolView name={{ios:'arrow.clockwise',android:'refresh',web:'refresh'}} tintColor={colors.ink} size={23}/>}
      </Pressable>}
      <MusicControl color={colors.ink}/>
    </View>}/>
    <View style={styles.viewport} onLayout={({nativeEvent:{layout:{width,height}}}) =>
      setViewport(current => current.width === width && current.height === height ? current : {width,height})}>
      {coverWidth > 0 && <FlatList
        style={{width:gridWidth}} contentContainerStyle={styles.grid} columnWrapperStyle={styles.gridRow}
        numColumns={2} data={books} ListHeaderComponent={syncBanner ? <>{syncBanner}</> : undefined}
        keyExtractor={book => book.id}
        renderItem={({item}) => {
          const last = item.passages.at(item.passages.indexOfId(lastByBook[item.id]));
          const installed = !!installedBooks[item.id];
          const latest = availableEdition(item.id);
          const hasUpdate = !!updateFor(item);
          const newBook = !builtInBooks.some(book => book.id === item.id) && !installed;
          const transfer = bookDownload?.id === item.id ? bookDownload : null;
          const progress = transfer ? Math.round(transfer.progress*100) : 0;
          const title = t(item.title);
          const label = `${title}, ${installed ? t('open') : t('download')}`;
          const passageNumber = last?.label.replace(/^(?:TEXTS?|PASSAGE)\s+/i, '');
          const description = installed
            ? last ? item.progressUnit === 'verse'
              ? formatUiMessage(t('Chapter {0} · Verse {1}'), last.chapter, passageNumber ?? last.label)
              : formatUiMessage(t('{0} · Passage {1}'), localChapter(last.chapterTitle), passageNumber ?? last.label)
              : t('Not started')
            : latest ? `${(latest.bytes/1e6).toFixed(1)} MB` : undefined;
          return <View style={{width:coverWidth}}>
            <Pressable accessibilityRole="button" accessibilityLabel={label}
              accessibilityHint={formatUiMessage(t('Press and hold for book options{0}'),description ? ` · ${description}` : '')}
              accessibilityActions={[{name:'bookOptions', label:t('Book options')}]}
              onAccessibilityAction={event => {if (event.nativeEvent.actionName === 'bookOptions') showOptions(item);}}
              accessibilityState={{busy:!!transfer}}
              onPress={() => {
                if (transfer) return;
                if (newBook && latest) showBookUpdate(item, latest);
                else openBook(item);
              }}
              onLongPress={() => showOptions(item)}
              style={({pressed}) => pressed && styles.pressed}>
              <View style={[styles.tile,{height:coverHeight,backgroundColor:colors.line}]}>
                <View style={styles.cover}>
                  {item.cover ? <Image source={item.cover} style={styles.artwork} resizeMode="contain" accessibilityIgnoresInvertColors accessible={false}/>
                    : <View style={[styles.artwork,styles.center]}><SymbolView name={{ios:'book',android:'menu_book',web:'menu_book'}} size={42} tintColor={colors.muted}/></View>}
                  {!transfer && (!installed || hasUpdate) && <View pointerEvents="none" style={styles.indicator}>
                    <SymbolView name={hasUpdate
                      ? {ios:'arrow.clockwise',android:'update',web:'update'}
                      : {ios:'arrow.down.to.line',android:'download',web:'download'}} size={17} tintColor="#fff"/>
                  </View>}
                </View>
              </View>
              <View style={[styles.caption,{minHeight:captionHeight}]} pointerEvents="none">
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={[styles.title,{color:colors.ink}]}>{title}</Text>
                {!!description && <Text numberOfLines={2} style={[styles.description,{color:colors.muted}]}>{description}</Text>}
              </View>
            </Pressable>
            {transfer && <>
              <View pointerEvents="none" accessibilityRole="progressbar"
                accessibilityLabel={`${title} ${translateUiVariant(t,'downloading','book cover')}`}
                accessibilityValue={{min:0,max:100,now:progress}} style={[styles.transfer,styles.center,{height:coverHeight}]}>
                {progress===0 || transfer.progress>=1 ? <ActivityIndicator color="#fff"/>
                  : <Text style={styles.progress}>{downloadProgressLabel(transfer.progress,appLanguage==='hi')}</Text>}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Cancel')} onPress={cancelDownload} style={[styles.cancel,{top:coverHeight-48}]}>
                <SymbolView name={{ios:'xmark',android:'close',web:'close'}} size={18} tintColor="#fff"/>
              </Pressable>
            </>}
          </View>;
        }}
      />}
    </View>
  </>;
}

const styles = StyleSheet.create({
  headerActions:{flexDirection:'row',alignItems:'center'},
  headerButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  viewport:{flex:1,alignItems:'center'},
  grid:{padding:GRID_PADDING,gap:GRID_GAP},
  gridRow:{gap:GRID_GAP},
  tile:{borderRadius:10,shadowColor:'#000',shadowOffset:{width:0,height:2},shadowOpacity:0.16,shadowRadius:5,elevation:2},
  cover:{flex:1,borderRadius:10,overflow:'hidden'},
  artwork:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  center:{alignItems:'center',justifyContent:'center'},
  pressed:{opacity:0.82},
  caption:{paddingTop:8,paddingHorizontal:2,gap:2},
  title:{fontSize:17,lineHeight:22,fontWeight:'700'},
  description:{fontSize:13,lineHeight:18},
  indicator:{position:'absolute',right:8,bottom:8,width:32,height:32,borderRadius:16,
    backgroundColor:'rgba(18,14,11,0.82)',alignItems:'center',justifyContent:'center'},
  transfer:{position:'absolute',top:0,left:0,right:0,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:10},
  progress:{color:'#fff',fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']},
  cancel:{position:'absolute',right:4,width:44,height:44,borderRadius:22,
    backgroundColor:'rgba(18,14,11,0.86)',alignItems:'center',justifyContent:'center'},
});
