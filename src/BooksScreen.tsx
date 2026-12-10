import { formatUiMessage, translateUiVariant } from './uiTranslations';
import { bhaktiCategory, isBhaktiBook } from './bhaktiContent';
import type { PassageMatch } from './bookRepository';
import { LibrarySearch } from './LibrarySearch';
import { MusicControl } from './MusicControl';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { books as builtInBooks, type Book } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookCatalogStore } from './bookCatalogStore';
import { downloadProgressLabel } from './downloadProgress';
import type { Palette } from './readingAppearance';
import { SectionHeader } from './SectionHeader';

const GRID_GAP = 12;
const GRID_PADDING = 16;
const MAX_GRID_WIDTH = 520;
const CAPTION_HEIGHT = 68;

export type BooksScreenProps = {
  books: Book[];
  bhakti?: boolean;
  colors: Palette;
  appLanguage: string;
  t(text: string): string;
  localChapter(title: string): string;
  checkingBooks: boolean;
  checkBookCatalog: BookCatalogStore['checkBookCatalog'];
  updates: ReturnType<BookCatalogStore['getSnapshot']>['library']['updates'];
  lastByBook: Record<string, string>;
  installedBooks: Record<string, BookEdition>;
  availableEdition(id: string): BookEdition | undefined;
  bookDownload: {id: string; progress: number} | null;
  openBook(book: Book): void;
  openPassage(book: Book, match: PassageMatch): void;
  searchPassages(bookId: string, query: string): Promise<PassageMatch[]>;
  openBookInfo(book: Book): void;
  showBookUpdate(book: Book, edition: BookEdition): void;
  cancelDownload(): void;
};

export function BooksScreen({
  books, bhakti = false, colors, appLanguage, t, localChapter, checkingBooks,
  checkBookCatalog, lastByBook, installedBooks, availableEdition, updates, bookDownload,
  openBook, openPassage, searchPassages, openBookInfo, showBookUpdate, cancelDownload,
}: BooksScreenProps) {
  const [viewport, setViewport] = useState({width:0,height:0});
  const [searchOpen, setSearchOpen] = useState(false);
  const {fontScale} = useWindowDimensions();
  const canCheck = Platform.OS !== 'web';
  const gridWidth = Math.min(viewport.width, MAX_GRID_WIDTH);
  const coverWidth = Math.max(0, (gridWidth - 2 * GRID_PADDING - GRID_GAP) / 2);
  const captionHeight = CAPTION_HEIGHT * Math.max(1, fontScale);
  // Size covers for one readable row. A second row can fit on taller screens.
  const availableCoverHeight = viewport.height - 2 * GRID_PADDING - captionHeight;
  const coverHeight = Math.min(coverWidth * 1.45, Math.max(112, availableCoverHeight));

  async function refresh(book?: Book) {
    const result = await checkBookCatalog(true);
    if (!result) return;
    if (result === 'failed') {
      Alert.alert(t("Check for book updates"), t("Couldn’t check. Try again when online."));
      return;
    }
    const matches = result.filter(({book: candidate}) => book ? candidate.id === book.id : isBhaktiBook(candidate.id) === bhakti);
    if (matches.length === 1) {
      showBookUpdate(matches[0].book, matches[0].edition);
    } else if (matches.length > 1) {
      Alert.alert(t("What’s new"), matches.map(({book,edition}) =>
        `${t(book.title)} · ${t("Version")} ${edition.version}\n${edition.notes}`).join('\n\n'));
    } else {
      Alert.alert(book ? t(book.title) : t("Check for book updates"),
        book ? t("No new edition is available for this book.") : t("No new book updates."));
    }
  }

  function showOptions(book: Book) {
    const options = [{text:t('About this book'), onPress:() => openBookInfo(book)}];
    if (canCheck && !checkingBooks) options.push({text:t('Check for a new edition'), onPress:() => {void refresh(book);}});
    Alert.alert(t(book.title), undefined, [...options,{text:t('Cancel'),style:'cancel'}], {cancelable:true});
  }

  return <>
    <SectionHeader title={t(bhakti ? 'Bhakti' : 'Books')} colors={colors} action={<View style={styles.headerActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={t(searchOpen ? 'Close search' : 'Search')}
        accessibilityState={{expanded:searchOpen}} style={styles.headerButton} onPress={() => {
          if (!searchOpen && canCheck) void checkBookCatalog(true);
          setSearchOpen(!searchOpen);
        }}>
        <SymbolView name={searchOpen ? {ios:'xmark',android:'close',web:'close'} : {ios:'magnifyingglass',android:'search',web:'search'}}
          tintColor={colors.ink} size={23}/>
      </Pressable>
      {canCheck && <Pressable accessibilityRole="button" accessibilityLabel={t("Check for book updates")}
        accessibilityState={{disabled:checkingBooks,busy:checkingBooks}} disabled={checkingBooks}
        onPress={() => void refresh()} style={styles.headerButton}>
        {checkingBooks ? <ActivityIndicator size="small" color={colors.ink}/> :
          <SymbolView name={{ios:'arrow.clockwise',android:'refresh',web:'refresh'}} tintColor={colors.ink} size={23}/>}
      </Pressable>}
      <MusicControl color={colors.ink}/>
    </View>}/>
    {searchOpen ? <LibrarySearch books={books} bhakti={bhakti} colors={colors} t={t}
      installedBooks={installedBooks} availableEdition={availableEdition} checkingBooks={checkingBooks}
      searchPassages={searchPassages} openPassage={openPassage} openBook={openBook} showBookUpdate={showBookUpdate}/>
    : <View style={styles.viewport} onLayout={({nativeEvent:{layout:{width,height}}}) =>
      setViewport(current => current.width === width && current.height === height ? current : {width,height})}>
      {coverWidth > 0 && <FlatList
        style={{width:gridWidth}} contentContainerStyle={styles.grid} columnWrapperStyle={styles.gridRow}
        numColumns={2} data={books.filter(book => isBhaktiBook(book.id) === bhakti)}
        keyExtractor={book => book.id}
        renderItem={({item}) => {
          const last = item.passages.at(item.passages.indexOfId(lastByBook[item.id]));
          const installed = !!installedBooks[item.id];
          const latest = availableEdition(item.id);
          const update = updates.find(entry => entry.book.id === item.id)?.edition;
          const downloadEdition = update ?? (installed ? undefined : latest);
          const newBook = !builtInBooks.some(book => book.id === item.id) && !installed;
          const transfer = bookDownload?.id === item.id ? bookDownload : null;
          const progress = transfer ? Math.round(transfer.progress*100) : 0;
          const title = t(item.title);
          const label = `${title}, ${installed ? t('open') : t('download')}`;
          const passageNumber = last?.label.replace(/^(?:TEXTS?|PASSAGE)\s+/i, '');
          const category = bhaktiCategory(item.id);
          const description = category ? t(category) : installed
            ? last ? item.progressUnit === 'verse'
              ? formatUiMessage(t('Chapter {0} · Verse {1}'), last.chapter, passageNumber ?? last.label)
              : formatUiMessage(t('{0} · Passage {1}'), localChapter(last.chapterTitle), passageNumber ?? last.label)
              : t('Not started')
            : latest ? `${((latest.bytes+(latest.cover?.bytes ?? 0))/1e6).toFixed(1)} MB` : undefined;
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
                </View>
              </View>
              <View style={[styles.caption,{minHeight:captionHeight}]} pointerEvents="none">
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={[styles.title,{color:colors.ink}]}>{title}</Text>
                {!!description && <Text numberOfLines={2} style={[styles.description,{color:colors.muted}]}>{description}</Text>}
              </View>
            </Pressable>
            {!transfer && downloadEdition && <Pressable accessibilityRole="button"
              accessibilityLabel={update ? formatUiMessage(t("Update {0}"), title) : `${t("Download")} ${title}`}
              onPress={() => showBookUpdate(item, downloadEdition)}
              style={[styles.indicator,{top:coverHeight-52}]}>
              <SymbolView name={{ios:'arrow.down.to.line',android:'download',web:'download'}} size={17} tintColor="#fff"/>
            </Pressable>}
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
    </View>}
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
  indicator:{position:'absolute',right:8,width:44,height:44,borderRadius:22,
    backgroundColor:'rgba(18,14,11,0.82)',alignItems:'center',justifyContent:'center'},
  transfer:{position:'absolute',top:0,left:0,right:0,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:10},
  progress:{color:'#fff',fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']},
  cancel:{position:'absolute',right:4,width:44,height:44,borderRadius:22,
    backgroundColor:'rgba(18,14,11,0.86)',alignItems:'center',justifyContent:'center'},
});
