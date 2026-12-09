import { useCallback, useContext } from 'react';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useAppLanguage } from './AppLanguage';
import { BookLibraryContext, useBookTransfers } from './BookRouteState';
import { BooksScreen } from './BooksScreen';
import { BooksSyncBanner } from './BooksSyncBanner';
import { BooksSurface } from './BooksSurface';
import { palettes } from './readingAppearance';
import { useTabState } from './TabState';
import { useBookLibraryCatalog } from './useBookCatalog';

export function BookCollectionTab({bhakti = false}: {bhakti?: boolean}) {
  const library = useContext(BookLibraryContext);
  const catalog = useBookLibraryCatalog();
  const {download, cancel} = useBookTransfers();
  const {appLanguage, t} = useAppLanguage();
  const focused = useIsFocused();
  const colors = palettes[useTabState(state => state.colorTheme)];
  const activate = library?.activate;
  useFocusEffect(useCallback(() => {activate?.();}, [activate]));
  if (!library) throw new Error('Missing book library provider');
  const syncPrompt = bhakti ? null : library.syncPrompt;
  return <BooksSurface focused={focused}>
    <BooksScreen bhakti={bhakti} {...library} {...catalog} syncBanner={syncPrompt && <BooksSyncBanner colors={colors} {...syncPrompt}/>} bookDownload={download} cancelDownload={cancel} colors={colors} appLanguage={appLanguage} t={t}/>
  </BooksSurface>;
}
