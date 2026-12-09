import { useCallback } from 'react';
import { formatUiMessage } from './uiTranslations';
import { Alert } from 'react-native';
import { catalogBook, type Book } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookCatalogStore } from './bookCatalogStore';
import type { createBookTransfers } from './bookTransfers';

export function useBookEditionActions({catalog,transfers,appLanguage,t,freedStorage,openInstalled}: {
  catalog:BookCatalogStore;
  transfers:ReturnType<typeof createBookTransfers>;
  appLanguage:string;
  t(text:string):string;
  freedStorage(bytes:number):string;
  openInstalled(book:Book):void;
}) {
  async function installBook(book:Book, startReading = false, edition = catalog.availableEdition(book.id)) {
    if (!edition || transfers.busy()) return;
    const compatibleBook = catalogBook(edition);
    if (!compatibleBook) return;
    try {
      const installed = await transfers.install(compatibleBook, edition);
      if (installed && startReading) openInstalled(compatibleBook);
    } catch (error) {
      console.warn('Could not install book edition', error);
      Alert.alert(t("Download failed"), t("The book could not be installed. Please try again."));
    }
  }
  function showBookUpdate(book:Book, edition:BookEdition) {
    const {installedBooks} = catalog.getSnapshot().library;
    const title = installedBooks[book.id] ? (formatUiMessage(t("Update {0}"), t(book.title))) : t(book.title);
    const details = `${t("Version")} ${edition.version} · ${((edition.bytes + (edition.cover?.bytes ?? 0)) / 1e6).toFixed(1)} MB\n\n${t("What’s new")}\n${edition.notes}`;
    Alert.alert(title, details, [
      {text:t('Cancel'), style:'cancel'},
      {text:t("Download"), onPress:() => void installBook(book, false, edition)},
    ]);
  }
  const confirmRemoveBook = useCallback((book:Book) => {
    const installed = catalog.getSnapshot().library.installedBooks[book.id];
    if (transfers.busy() || !installed) return;
    const size=freedStorage(installed.bytes);
    const impact=t("This book will be unavailable offline until you download it again. Your reading progress, saved passages, and notes will stay on this device.");
    Alert.alert(t("Remove download?"), `${t(book.title)} · ${size}\n\n${impact}`, [
      {text:t("Cancel"),style:'cancel'},
      {text:t("Remove download"),style:'destructive',onPress:() => { void (async () => {
        try {
          await transfers.remove(book.id);
        } catch {Alert.alert(t("Could not remove download"), t("Please try again."));}
      })();}},
    ]);
  }, [catalog,transfers,freedStorage,t]);
  return {installBook,showBookUpdate,confirmRemoveBook};
}
