import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { isBhaktiBook } from './bhaktiContent';
import type { Book } from './book';
import type { BooksScreenProps } from './BooksScreen';
import type { PassageMatch } from './bookRepository';
import { translate } from './uiTranslations';

type Match = {book: Book; passage: PassageMatch};
type Props = Pick<BooksScreenProps, 'books' | 'colors' | 't' | 'installedBooks' | 'availableEdition'
  | 'checkingBooks' | 'searchPassages' | 'openPassage' | 'openBook' | 'showBookUpdate'> & {bhakti: boolean};

export function LibrarySearch({books, bhakti, colors, t, installedBooks, availableEdition, checkingBooks,
  searchPassages, openPassage, openBook, showBookUpdate}: Props) {
  const [input, setInput] = useState('');
  const [results, setResults] = useState<{query:string; matches:Match[]; failed:boolean}>();
  const query = input.trim();
  const collection = useMemo(() => books.filter(book => isBhaktiBook(book.id) === bhakti), [books,bhakti]);
  const titleMatches = query ? collection.filter(book => [book.title, book.shortTitle, translate('hi', book.title)]
    .some(name => name.toLowerCase().includes(query.toLowerCase()))) : [];
  const searchText = query.length >= 2;
  const current = results?.query === query ? results : undefined;

  useEffect(() => {
    if (!searchText) return;
    let canceled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const matches: Match[] = [];
        let failed = false;
        for (const book of collection) {
          if (canceled || matches.length >= 60) break;
          if (!installedBooks[book.id]) continue;
          try {
            const passages = await searchPassages(book.id, query);
            matches.push(...passages.slice(0,60 - matches.length).map(passage => ({book,passage})));
          } catch {
            failed = true;
          }
        }
        if (!canceled) setResults({query,matches,failed});
      })();
    }, 240);
    return () => { canceled = true; clearTimeout(timer); };
  }, [collection, installedBooks, query, searchText, searchPassages]);

  const placeholder = t(bhakti ? 'Search prayers and passages' : 'Search books and passages');
  return <View style={styles.screen}>
    <TextInput autoFocus autoCorrect={false} autoCapitalize="none" returnKeyType="search"
      accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={colors.muted}
      value={input} onChangeText={setInput} maxLength={200}
      style={[styles.input,{backgroundColor:colors.white,borderColor:colors.line,color:colors.ink}]}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
      {titleMatches.length > 0 && <Text accessibilityRole="header" style={[styles.heading,{color:colors.ink}]}>{t('Titles')}</Text>}
      {titleMatches.map(book => {
        const installed = !!installedBooks[book.id];
        const edition = availableEdition(book.id);
        const canOpen = installed || !!edition;
        return <Pressable key={book.id} accessibilityRole="button" disabled={!canOpen}
          style={[styles.result,{borderColor:colors.line}]} onPress={() => {
            Keyboard.dismiss();
            if (installed) openBook(book);
            else if (edition) showBookUpdate(book,edition);
          }}>
          <Text style={[styles.title,{color:colors.ink}]}>{t(book.title)}</Text>
          <Text style={{color:colors.muted}}>{t(installed ? 'Downloaded' : 'Available to download')}</Text>
        </Pressable>;
      })}
      {searchText && current && current.matches.length > 0 && <Text accessibilityRole="header" style={[styles.heading,{color:colors.ink}]}>{t('Passages')}</Text>}
      {searchText && current?.matches.map(({book,passage}) => <Pressable key={passage.id} accessibilityRole="button"
        style={[styles.result,{borderColor:colors.line}]} onPress={() => {Keyboard.dismiss(); openPassage(book,passage);}}>
        <Text style={[styles.title,{color:colors.ink}]}>{t(book.title)}</Text>
        <Text numberOfLines={3} style={[styles.excerpt,{color:colors.muted}]}>{passage.excerpt}</Text>
      </Pressable>)}
      {(checkingBooks || (searchText && !current)) && <ActivityIndicator color={colors.accent}/>}
      {!!query && !checkingBooks && titleMatches.length === 0 && (!searchText || (current && !current.failed && !current.matches.length))
        && <Text accessibilityLiveRegion="polite" style={{color:colors.muted}}>{t('No results found.')}</Text>}
      {searchText && current?.failed && <Text accessibilityLiveRegion="polite" style={{color:colors.muted}}>{t('Some downloaded passages couldn’t be searched.')}</Text>}
      {!query && <Text style={{color:colors.muted}}>{t('Search catalog titles and text in downloaded books.')}</Text>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen:{flex:1,width:'100%',maxWidth:640,alignSelf:'center',paddingHorizontal:16,paddingTop:12,gap:12},
  input:{minHeight:48,borderWidth:1,borderRadius:12,paddingHorizontal:12,fontSize:16},
  results:{paddingBottom:24},
  heading:{fontSize:18,fontWeight:'700',marginTop:12,marginBottom:4},
  result:{paddingVertical:12,gap:4,borderBottomWidth:StyleSheet.hairlineWidth},
  title:{fontSize:16,fontWeight:'600'},
  excerpt:{fontSize:15,lineHeight:22},
});
