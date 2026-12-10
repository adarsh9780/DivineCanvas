import { formatUiMessage, translateUiVariant, localizeChapterTitle, localizeChapterDetail, localizeChapterProgress } from './uiTranslations';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Alert, AppState, LayoutAnimation, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type * as SQLite from 'expo-sqlite';
import { openAppDatabase, saveAppSetting } from './appDatabase';
import { useMusicLibraryState } from './useMusicLibrary';
import { useReaderMusicPlayback } from './useReaderMusicPlayback';
import { usePlaybackPreferencesState } from './usePlaybackPreferences';
import { useAnnotationsState } from './useAnnotations';
import { ReaderWalkthroughProvider, useReaderWalkthrough } from './useReaderWalkthrough';
import { isBhaktiBook } from './bhaktiContent';
import { usePathname, useRouter } from 'expo-router';
import { useTabState } from './TabState';
import { BookInformationContext, BookLibraryContext, BookTransfersContext, ChapterNavigationContext, SavedPassagesContext, type BookLibraryActions } from './BookRouteState';
import { ReaderSceneContext, type ReaderSceneState } from './ReaderScene';
import { VoiceDownloadNoticeContext } from './BooksSurface';
import { sharePassageImage } from './shareImage';
import { useReadingPositionSync } from './useReadingPositionSync';
import { readingSyncAvailable, readingSyncPreferenceKey, RECORD_SYNC_POSITION } from './readingSync';
import { accountEnabled, loadAccountSession, type AccountSession } from './accountSession';
import { flushTranslationReports, queueTranslationReport, translationReportsEnabled, type TranslationReport } from './translationReports';
import { DEFAULT_MUSIC_ID, MUSIC_TRACKS } from './musicLibrary';
import { ChapterScrubber } from './ChapterScrubber';
import { MusicControlContext } from './MusicControl';
import type { ModelSession } from './speech/modelSession';
import { useVoiceModels } from './speech/useVoiceModels';
import { useReaderNarrationTransport } from './useReaderNarrationTransport';
import { useNarrationQueue } from './useNarrationQueue';
import { createDictionaryLookup } from './dictionaryLookup';
import { DictionaryContext, useDictionaryState } from './DictionaryState';
import { offlineDictionaryRepository } from './dictionary';
import type { DictionaryRepository } from './dictionaryRepository';
import { cachedSpeech, pruneSpeechCache, speechCacheSize } from './speech/speechCache';
import { useReaderInteractions } from './useReaderInteractions';
import { useAppLanguage } from './AppLanguage';
import { ReaderHeaderContext, type ReaderHeaderState } from './ReaderHeader';
import { ReaderViewportContext, type ReaderViewportState, type ScrollToPassage } from './ReaderViewport';
import { ReaderPassagePage } from './ReaderPassagePage';
import { useReaderPositionNavigation } from './useReaderPositionNavigation';
import { useReaderAutoScroll } from './useReaderAutoScroll';
import { useBookText } from './useBookText';
import { BookCatalogContext, useBookCatalog, useBookCatalogState } from './useBookCatalog';
import { createBookTransfers } from './bookTransfers';
import { offlineBookRepository } from './bookDownloads';
import type { BookRepository, PassageMatch } from './bookRepository';
import { useBookEditionActions } from './useBookEditionActions';
import { GITA_BOOK_ID, passages as gitaPassages, type Book, type Passage } from './book';
import { useBooksSession } from './BooksSession';
import { createReadingProgressCoordinator } from './readingProgressCoordinator';
import { sqliteReadingProgress, type ReadingProgressStore } from './readingProgressStore';
import { chapterReadingProgress } from './readingProgress';
import { palettes, Palette } from './readingAppearance';
import { ChapterImageNavigationProvider, DownloadedResourcesProvider, ReadingAccountProvider, ReadingVoiceProvider } from './readerFeatureScopes';
import { useReaderSettingsIO } from './ReaderFeatureProviders';
import { shallowEqual } from './featureScope';
import { useAppearanceState } from './useReadingAppearance';
import { useProfileNavigationState } from './useProfileNavigation';

type Screen = 'read' | 'chapters' | 'saved' | 'books';

const EMPTY_CHAPTER_POSITIONS: Record<number, string> = {};

export default function ReaderProvider({
  children, bookRepository = offlineBookRepository, dictionaryRepository = offlineDictionaryRepository, createVoiceSession, createProgressStore = sqliteReadingProgress,
}: {children: React.ReactNode; bookRepository?: BookRepository; dictionaryRepository?: DictionaryRepository; createVoiceSession?: () => ModelSession; createProgressStore?: (database: SQLite.SQLiteDatabase) => ReadingProgressStore}) {
  const englishDictionary = dictionaryRepository.forPair('en', 'en');
  const {appLanguage, t} = useAppLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const isBooksActive = pathname==='/' || pathname==='/reader' || pathname==='/bhakti/reader';
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();

  const scrollToPassage = useRef<ScrollToPassage | null>(null);
  const attachScroll = useCallback((scroll:ScrollToPassage | null) => {scrollToPassage.current=scroll;}, []);
  const db = useRef<SQLite.SQLiteDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Pick<AccountSession, 'email' | 'name' | 'userId'> | null>(null);
  const [lastSignInPrompt, setLastSignInPrompt] = useState(0);
  const [foregroundTime, setForegroundTime] = useState(() => Date.now());
  const [profileLoaded, setProfileLoaded] = useState(false);
  const profileUpdated = useRef(false);
  const updateProfile = useCallback((session: Pick<AccountSession, 'email' | 'name' | 'userId'> | null) => {
    profileUpdated.current = true;
    setProfile(session ? { email: session.email, name: session.name, userId: session.userId } : null);
  }, []);
  useEffect(() => {
    if (!accountEnabled) return;
    let active = true;
    void loadAccountSession().then(session => {
      if (active && !profileUpdated.current && session) setProfile({ email: session.email, name: session.name, userId: session.userId });
    }).catch(() => {}).finally(() => { if (active) setProfileLoaded(true); });
    return () => { active = false; };
  }, []);

  const readerView = useRef<React.ComponentRef<typeof View>>(null);
  const sharing = useRef(false);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const profileNavigation = useProfileNavigationState(state => state, shallowEqual);
  const {openSettingsPage} = profileNavigation;
  const {tabStore, savePreference} = useReaderSettingsIO(state => state, shallowEqual);
  const colorTheme = useTabState(state => state.colorTheme);
  const {background, defaultImmersive, hydrateAppearance, fontSize, imageFilters, activeImages,
    setPickerBookId, setPickerChapter, setChapterSearch, setImagePickerReturn,
    imageForChapter, shuffleMessage, setShuffleMessage, shuffleChapterImages} = useAppearanceState(state => ({
    background:state.background, defaultImmersive:state.defaultImmersive, hydrateAppearance:state.hydrateAppearance,
    fontSize:state.fontSize, imageFilters:state.imageFilters, activeImages:state.activeImages,
    setPickerBookId:state.setPickerBookId, setPickerChapter:state.setPickerChapter, setChapterSearch:state.setChapterSearch,
    setImagePickerReturn:state.setImagePickerReturn, imageForChapter:state.imageForChapter, shuffleMessage:state.shuffleMessage,
    setShuffleMessage:state.setShuffleMessage, shuffleChapterImages:state.shuffleChapterImages,
  }), shallowEqual);
  const colors = palettes[colorTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [screen, setScreen] = useState<Screen>('books');
  const bookCatalog = useBookCatalog(bookRepository, (pathname === '/' && screen === 'books') || pathname === '/bhakti');
  const {books, installedBooks} = useBookCatalogState(bookCatalog, state => state.library);
  const {refreshInstalled} = bookCatalog;
  const startupBooks = useRef(books);

  const [immersive, setImmersive] = useState(false);
  function changeImmersive(value:boolean) {if (value===immersive) return; LayoutAnimation.easeInEaseOut(); setImmersive(value);}
  const [readerMenuOpen, setReaderMenuOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<(Omit<TranslationReport, 'message'> & { reference: string }) | null>(null);
  const savedFromReaderMenu = useRef(false);
  const activateBookScreen = useCallback((next:Screen) => {setScreen(next); if (next === 'books') setImmersive(false); if (next === 'read' && savedFromReaderMenu.current) {savedFromReaderMenu.current=false; setReaderMenuOpen(true);}}, [setScreen, setImmersive, setReaderMenuOpen]);
  const activateBooks = useCallback(() => activateBookScreen('books'), [activateBookScreen]);
  const activateReader = useCallback(() => activateBookScreen('read'), [activateBookScreen]);
  const activateSaved = useCallback(() => activateBookScreen('saved'), [activateBookScreen]);
  const session = useBooksSession();
  const reading = useSyncExternalStore(session.subscribe,session.getSnapshot,session.getSnapshot);
  const {bookId:activeBookId,language} = reading;
  const index = reading.previewPosition ?? reading.position;
  const activeBook = books.find(book => book.id === activeBookId) ?? books[0];
  const {passages, chapters} = activeBook;
  const {
    hydrate:hydratePlayback, autoScrollEnabled, setAutoScrollEnabled, autoScrollSeconds,
    backgroundReadingAudio,
    musicVolume, musicEnabled,
    playThroughoutApp, setMusicOverride, currentMusic, setCurrentMusic,
  } = usePlaybackPreferencesState(state => state, shallowEqual);
  const [touchingReader, setTouchingReader] = useState(false);
  const [chapterScrubbing,setChapterScrubbing] = useState(false);
  const [scrollingPassages,setScrollingPassages] = useState(false);
  const [languageControlWidth,setLanguageControlWidth] = useState(110);
  const [webAudioMenuOpen,setWebAudioMenuOpen] = useState(false);
  const [interactionCount, setInteractionCount] = useState(0);
  const continuationNavigator = useRef<{advance:()=>boolean; hasMore:()=>boolean} | null>(null);
  const [continuationPending, setContinuationPending] = useState(false);
  const registerContinuation = useCallback((navigator:{advance:()=>boolean; hasMore:()=>boolean}|null) => {continuationNavigator.current=navigator; setContinuationPending(!!navigator?.hasMore());}, []);
  const onContinuationChange = useCallback(() => {setContinuationPending(!!continuationNavigator.current?.hasMore()); setInteractionCount(value => value+1);}, [setInteractionCount]);
  const [voiceSettings, setVoiceSettings] = useState<string>();
  const [pendingVoiceStart, setPendingVoiceStart] = useState<{bookId:string; passageId:string; language:'en'|'hi'|'sa'} | null>(null);
  const dictionary = useMemo(() => createDictionaryLookup(dictionaryRepository, Platform.OS !== 'web'), [dictionaryRepository]);
  const dictionaryOpen = useDictionaryState(dictionary, state => state.lookup !== null);
  const dictionaryInstalled = useDictionaryState(dictionary, state => state.installed);
  function showWord(word: string, lang: 'en' | 'hi' | 'sa') {
    const open = dictionary.getSnapshot().lookup !== null;
    const result = dictionary.show(word, lang);
    if (!open) router.push(pathname.startsWith('/bhakti') ? '/bhakti/dictionary-sheet' : '/dictionary-sheet');
    return result;
  }
  const [speechCacheBytes,setSpeechCacheBytes] = useState(0);
  useEffect(() => {const timer=setTimeout(() => {try {pruneSpeechCache(); setSpeechCacheBytes(speechCacheSize());} catch { /* Cache is optional. */ }},0); return () => clearTimeout(timer);}, [pathname]);
  const [appActive, setAppActive] = useState(AppState.currentState == null || AppState.currentState === 'active');
  const {
    readAloud,armReadAloud,invalidateNarration,readAloudRef,narrationOwnsControls,remoteReadingPaused,narrationNavigationRevision,
    narrationQueue,attachNarration,narrating,setNarrating,narrationError,setNarrationError,narrationPlayer,narrationPreparing,
    backgroundPlaybackAvailable,nativeBackgroundAudio,narrationMetadata,prepareNarrationPlayback,stopNarration,
    stopReadAloud,resumeReadAloud,pauseReadAloud,
  } = useReaderNarrationTransport({activeBook, getPosition:session.getPosition, backgroundReadingAudio, t});
  const readingAudioAllowed = appActive || nativeBackgroundAudio;
  const readingOpen = screen === 'read' && (pathname === '/reader' || pathname === '/bhakti/reader');
  const {previewMusic, setPreviewMusic, pauseMusic, retryMusic, setMusicError, musicFailed, waitingForMusic}
    = useReaderMusicPlayback({
      appLanguage, narrationPlayer, nativeBackgroundAudio, narrationOwnsControls, readAloud, readAloudRef,
      remoteReadingPaused, readingOpen, appActive, ready, musicEnabled, playThroughoutApp,
      musicVolume, narrating, currentMusic, setCurrentMusic,
    });
  const downloadedMusic = useMusicLibraryState(state => state.downloadedMusic);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      setAppActive(state === 'active');
      if (state === 'active') setForegroundTime(Date.now());
    });
    return () => subscription.remove();
  }, []);



  const {saved, notes, editing, setEditing, hydrateAnnotations, toggle} = useAnnotationsState(state => state, shallowEqual);
  const [bookInfo, setBookInfo] = useState<Book | null>(null);
  const {readText, duringChange, clearText, textWindow, windowRows, currentText, currentPassage, savedText, bookTextError} =
    useBookText({repository:bookRepository, book:activeBook, position:index, edition:installedBooks[activeBookId], ready,
      savedVisible:screen==='saved', saved, notes});
  const bookTransfers = useMemo(() => createBookTransfers(bookRepository, {
    duringChange,
    changed(id) {refreshInstalled(); clearText(id);},
  }), [bookRepository,duringChange,clearText,refreshInstalled]);
  const clearBookInfo = useCallback(() => setBookInfo(null), []);
  const textReady = !!currentText;
  const walkthrough = useReaderWalkthrough({ready, readingOpen, textReady, appLanguage});
  const {walkthroughVisible,walkthroughSheetOpen,walkthroughStep,walkthroughSaving,setWalkthroughStep,
    finishWalkthrough,hydrateWalkthrough,offerWalkthrough} = walkthrough;
  const [progress] = useState(createReadingProgressCoordinator);
  const {allPositions:positionsByBook,allLast:lastByBook} = useSyncExternalStore(progress.subscribe,progress.getSnapshot,progress.getSnapshot);
  const chapterPositions = positionsByBook[activeBook.id] ?? EMPTY_CHAPTER_POSITIONS;
  const {pinching, selectedWord, clearSelection, resetWordTap, protectSelection, selectPassageWord,
    copySelection, cancelPendingLanguageTap, suppressPassageTap, passageTouches, surfaceTouches} = useReaderInteractions({
    enabled:screen==='read' && isBooksActive && !readerMenuOpen && !dictionaryOpen,
    languageTapEnabled:!webAudioMenuOpen,
    bookId:activeBookId, position:index, language, t, showWord, changeImmersive,
    switchReadingLanguage:() => switchReadingLanguage(),
    onInteractionStart:() => setTouchingReader(true),
    onInteractionEnd:() => {setTouchingReader(false); setInteractionCount(count => count + 1);},
  });
  const [readerHeight, setReaderHeight] = useState(Math.max(200, height - 180));

  useEffect(() => { (async () => {
    try {
      const database = await openAppDatabase();
      db.current = database;
      await hydrateAnnotations();
      const savedBook = await database.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'active-book'");
      const selectedBook = startupBooks.current.find(book => book.id === savedBook?.value) ?? startupBooks.current[0];
      const loadedProgress = await createProgressStore(database).load();
      progress.hydrate(loadedProgress);
      const {allLast} = loadedProgress;
      const lang = await database.getFirstAsync<{value: string}>("SELECT value FROM settings WHERE key = 'language'");
      const savedLanguage = lang?.value;
      session.openBook(selectedBook,allLast[selectedBook.id],
        savedLanguage === 'en' || savedLanguage === 'hi' || savedLanguage === 'sa' ? savedLanguage : 'hi');
      const appearanceRows = await database.getAllAsync<{key: string; value: string}>("SELECT key, value FROM settings WHERE key IN ('background', 'font-size', 'gita-backgrounds', 'chapter-background-overrides', 'chapter-background-seeds', 'reader-walkthrough-seen', 'sign-in-prompt-last-shown', 'default-fullscreen', 'color-theme', 'image-tone', 'image-blur', 'music-enabled', 'music-everywhere', 'music-volume', 'music-order', 'music-excluded', 'music-current', 'background-reading-audio', 'auto-scroll-enabled', 'auto-scroll-seconds', 'voice-selections')");
      const values = Object.fromEntries(appearanceRows.map(row => [row.key, row.value]));
      setVoiceSettings(values['voice-selections']);
      hydrateWalkthrough(values['reader-walkthrough-seen']);
      setLastSignInPrompt(Number(values['sign-in-prompt-last-shown']) || 0);
      hydratePlayback(values);
      await hydrateAppearance(values);
      setReady(true);
    } catch { Alert.alert(t("Unable to open local storage"), t("Please restart the app and try again.")); }
  })(); }, [t, createProgressStore, progress, session, hydratePlayback, hydrateWalkthrough, hydrateAnnotations, hydrateAppearance]);

  const setting = saveAppSetting;
  const openChapterImages = useCallback((origin:'reading'|null) => {
    const {position, previewPosition} = session.getSnapshot();
    setPickerBookId(activeBook.id);
    setPickerChapter(passages.at(previewPosition ?? position)?.chapter ?? 1);
    setChapterSearch('');
    setShuffleMessage('');
    setImagePickerReturn(origin);
    setReaderMenuOpen(false);
    if (origin===null && !profileNavigation.isWideIPad) {
      router.navigate({pathname:'/settings/[page]',params:{page:'chapter-images'}});
    } else openSettingsPage('chapter-images');
  }, [session,activeBook.id,passages,setPickerBookId,setPickerChapter,setChapterSearch,setShuffleMessage,
    setImagePickerReturn,setReaderMenuOpen,profileNavigation.isWideIPad,router,openSettingsPage]);

  useEffect(() => {
    const database = db.current;
    if (!ready || !appActive || !translationReportsEnabled || !database) return;
    const flush = () => void flushTranslationReports(database).catch(console.warn);
    flush();
    const timer = setInterval(flush, 60_000);
    return () => clearInterval(timer);
  }, [ready, appActive]);

  function openTranslationReport() {
    const edition = installedBooks[activeBook.id]?.sha256;
    if (!edition || !currentPassage || !currentText?.[language]) return;
    setReportTarget({ bookId: activeBook.id, passageId: currentPassage.id, language, edition, reference: `${t(activeBook.title)} · ${currentPassage.chapterTitle} · ${currentPassage.label}` });
  }

  async function sendTranslationReport(message: string) {
    const database = db.current;
    if (!database || !reportTarget) throw new Error('Report storage unavailable');
    const { bookId, passageId, language, edition } = reportTarget;
    const reportId = await queueTranslationReport(database, { bookId, passageId, language, edition, message });
    const result = await flushTranslationReports(database, reportId).catch(() => 'queued');
    setReportTarget(null);
    if (result === 'sent') {
      Alert.alert(t("Report sent"));
    } else if (result === 'rejected') {
      Alert.alert(t("Report couldn’t be sent"),
        t("The report is saved on this device."));
    } else {
      Alert.alert(t("Report saved"),
        t("We’ll try again while the app is open."));
    }
  }

  function openNote(id:string) {setEditing(id); router.push(pathname.startsWith('/bhakti') ? '/bhakti/note-editor' : '/note-editor');}
  const profileUserId = profile?.userId;
  const {readingSyncEnabled, setReadingSync} = useReadingPositionSync({
    db, ready, appActive, profileUserId, books, setting, createProgressStore,
    progress,
  });

  const rememberPosition = useCallback((i: number, fromNarration = false) => {
    const book = books.find(candidate => candidate.id === activeBookId) ?? books[0];
    const passage = book.passages.at(i);
    const database = db.current;
    if (!passage || !database || session.getSnapshot().bookId !== book.id) return;
    const previousIndex = session.getPosition();
    if (!fromNarration && previousIndex !== i) invalidateNarration();
    if (i !== previousIndex) { clearSelection(); }
    resetWordTap();
    session.jumpToPassage(book,passage.id);
    const syncTimestamp = Date.now();
    void progress.saveLocal({bookId:book.id, chapter:passage.chapter, passageId:passage.id}, async () => {
      await createProgressStore(database).save(book.id, passage.chapter, passage.id);
      if (readingSyncEnabled && profileUserId && i !== previousIndex) {
        try {
          const consent = await database.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key = ?', readingSyncPreferenceKey(profileUserId));
          if (consent?.value === 'true') await database.runAsync(RECORD_SYNC_POSITION, profileUserId, book.id, passage.id, syncTimestamp, 1);
        } catch { /* The offline position has already been saved. */ }
      }
    }).catch(() => Alert.alert(t("Reading position could not be saved"), t("Please try opening this passage again.")));
  }, [activeBookId, books, createProgressStore, clearSelection, resetWordTap, session, progress, t, readingSyncEnabled, profileUserId, invalidateNarration]);
  async function sharePassage(passage: Passage) {
    if (sharing.current) return;
    const view = readerView.current;
    if (!view) return;
    sharing.current = true;
    setSharingId(passage.id);
    try {
      // Let React commit the hidden actions before capturing the visible page.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      await sharePassageImage(view, `${passage.id.replace(/[^a-z0-9-]/gi, '-')}.png`);
    } catch {
      Alert.alert(t("Could not share this passage"), t("Please try again."));
    } finally {
      sharing.current = false;
      setSharingId(null);
    }
  }
  function openBookInfo(book:Book) { setBookInfo(book); router.push(isBhaktiBook(book.id) ? '/bhakti/book-info' : '/book-info'); }
  const {
    installed:modelInstalled, downloadBytes:modelDownloadBytes, storageBytes:voiceStorageBytes,
    runtimeAvailable, voiceSelections, modelRevision, downloadingModel, voiceDownload,
    updateVoiceSelections, downloadModel, previewVoice, beginPreview, removeModel, cancelDownload, isBusy, synthesize,
  } = useVoiceModels({createVoiceSession, stopReadAloud, savePreference, t, initialValues:voiceSettings});
  const voiceInstalled = runtimeAvailable && modelRevision >= 0 && modelInstalled(voiceSelections[language].model);
  const voiceSelectionKey=JSON.stringify(voiceSelections[language]);
  const requestVoice = useCallback((passage: Passage, targetBookId:string = activeBookId, targetLanguage:'en'|'hi'|'sa' = language) => {
    if (!runtimeAvailable) {Alert.alert(t("Development build needed"), t("The offline voice requires an app build with the speech runtime. Expo Go cannot run it.")); return;}
    if (isBusy()) {Alert.alert(t("Download in progress"), t("The reading voice is already downloading.")); return;}
    Alert.alert(t("Download offline voice?"), `${voiceSelections[targetLanguage].model} · ${t("up to")} ${(modelDownloadBytes(voiceSelections[targetLanguage].model)/1000000).toFixed(1)} MB`, [
      {text:t("Not now"), style:'cancel'},
      {text:t("Download"), onPress:() => {setPendingVoiceStart({bookId:targetBookId, passageId:passage.id, language:targetLanguage}); void downloadModel(voiceSelections[targetLanguage].model).then(result=>{if(result!=='success')setPendingVoiceStart(null);});}},
    ]);
  }, [activeBookId, downloadModel, isBusy, language, modelDownloadBytes, runtimeAvailable, t, setPendingVoiceStart, voiceSelections]);

  function cancelVoiceDownload() {setPendingVoiceStart(null); cancelDownload();}
  const freedStorage = useCallback((bytes:number) => {
    const size=`${(bytes/1e6).toFixed(1)} MB`;
    return formatUiMessage(t("Frees {0}"), size);
  }, [t]);
  function downloadedResourceBytes() {
    const modelTotal = voiceStorageBytes();
    const bookTotal = books.reduce((sum,book)=>sum+(installedBooks[book.id] ? installedBooks[book.id]?.bytes ?? 0 : 0),0);
    const musicTotal = MUSIC_TRACKS.reduce((sum,track)=>sum+(track.id!==DEFAULT_MUSIC_ID && downloadedMusic[track.id] ? track.bytes : 0),0);
    return modelTotal + bookTotal + musicTotal + speechCacheBytes + (dictionaryInstalled ? (englishDictionary?.installedBytes() ?? 0) : 0);
  }
  const deleteDictionary = useCallback(async () => {
    try {await dictionary.removeEnglish();}
    catch (error) {Alert.alert(t("Could not remove dictionary"), error instanceof Error ? error.message : t("Please try again."));}
  }, [dictionary,t]);
  const confirmRemoveDictionary = useCallback(() => {
    Alert.alert(t("Remove download?"), `${t("English dictionary")} · ${freedStorage(dictionary.english?.installedBytes() ?? 0)}\n\n${t("Offline English word lookup will be unavailable until you download the dictionary again.")}`, [
      {text:t("Cancel"),style:'cancel'},
      {text:t("Remove download"),style:'destructive',onPress:deleteDictionary},
    ]);
  }, [deleteDictionary,dictionary,freedStorage,t]);
  const installDictionaryFromSettings = useCallback(async () => {
    const englishDictionary = dictionary.english;
    if (!englishDictionary || dictionary.getSnapshot().progress !== null ||
        (dictionary.getSnapshot().installed && !englishDictionary.canUpgrade())) return;
    try {await dictionary.installEnglish();}
    catch {Alert.alert(t("Dictionary download failed"), t("The dictionary could not be downloaded. Check your internet connection and try again later."));}
  }, [dictionary,t]);
  const narrationAllowed = ready && readingOpen && readingAudioAllowed && !walkthroughVisible &&
    editing === null && !dictionaryOpen && sharingId === null;
  useEffect(() => {
    if (!ready || !readingOpen || !readAloud || !runtimeAvailable || voiceInstalled || voiceDownload!==null || !currentPassage) return;
    const timer=setTimeout(()=>{stopReadAloud();requestVoice(currentPassage);},0);
    return ()=>clearTimeout(timer);
  }, [ready,readingOpen,readAloud,runtimeAvailable,voiceInstalled,voiceDownload,currentPassage,stopReadAloud,requestVoice]);

  useEffect(() => {
    if (!pendingVoiceStart || !voiceInstalled || voiceDownload !== null || !textReady || !narrationAllowed) return;
    const timer = setTimeout(() => {
      setPendingVoiceStart(null);
      if (activeBookId !== pendingVoiceStart.bookId || passages.at(index)?.id !== pendingVoiceStart.passageId || language !== pendingVoiceStart.language) return;
      if (autoScrollEnabled) {
        setAutoScrollEnabled(false);
      }
      armReadAloud();
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingVoiceStart, voiceInstalled, voiceDownload, textReady, narrationAllowed, activeBookId, passages, index, language, autoScrollEnabled, setAutoScrollEnabled, armReadAloud]);


  const generateNarration = useCallback((position: number, signal: AbortSignal) => {
    const choice = voiceSelections[language];
    return synthesize(choice.model, async engine => {
      const voice = engine.info.voices.find(candidate => candidate.id === choice.voiceId && candidate.languages.includes(language));
      if (!voice) throw new Error(t('No voice is available for this language.'));
      const row = await readText(activeBookId,reader => reader.readAt(position));
      if (signal.aborted) throw new Error('Speech cancelled.');
      if (!row?.[language]?.trim()) throw new Error(t('Could not read this passage'));
      return cachedSpeech(engine, {text:row[language], language, voiceId:voice.id, rate:choice.rate,
        expressiveness:choice.model === 'ninada' ? choice.expressiveness : undefined}, signal);
    }, signal);
  }, [synthesize, voiceSelections, language, readText, activeBookId, t]);
  const narrationStarted = useCallback(() => setNarrating(true), [setNarrating]);
  const applyNarrationPosition = useCallback((position: number) => {
    // Save the position even when the screen is locked.
    rememberPosition(position,true);
    if (AppState.currentState === 'active') scrollToPassage.current?.(position,false);
  }, [rememberPosition]);
  const narrationFailed = useCallback((error: unknown) => {
    stopReadAloud();
    setNarrationError(true);
    console.warn('Could not read this passage:', error);
  }, [stopReadAloud, setNarrationError]);
  useNarrationQueue({
    session:narrationQueue, attach:attachNarration, navigationRevision:narrationNavigationRevision, allowed:narrationAllowed,
    enabled:narrationAllowed && readAloud && textReady && voiceInstalled && runtimeAvailable,
    requested:readAloudRef, bookId:activeBookId, language, position:index, count:passages.length,
    background:nativeBackgroundAudio, selectionKey:voiceSelectionKey, player:narrationPlayer,
    generate:generateNarration, prepare:prepareNarrationPlayback, started:narrationStarted, stop:stopNarration,
    progress:applyNarrationPosition, finish:stopReadAloud, failed:narrationFailed,
  });

  useEffect(() => {
    if (!narrationOwnsControls || !nativeBackgroundAudio) return;
    narrationPlayer.updateLockScreenMetadata(narrationMetadata(index));
  }, [narrationOwnsControls, nativeBackgroundAudio, narrationPlayer, narrationMetadata, index]);

  useEffect(() => {
    if (!appActive || !readingOpen) return;
    const frame = requestAnimationFrame(() => {
      if (narrationQueue.current) scrollToPassage.current?.(session.getPosition(),false);
    });
    return () => cancelAnimationFrame(frame);
  }, [appActive, readingOpen, narrationQueue, session]);

  function toggleReadAloud(value: boolean) {
    if (value) setNarrationError(false);
    if (!value) { stopReadAloud(); return; }
    if (!readingOpen) {
      openBook(activeBook, false, true);
      return;
    }
    if (!runtimeAvailable || !voiceInstalled) {
      requestVoice(currentPassage);
      return;
    }
    if (autoScrollEnabled) {
      setAutoScrollEnabled(false);
    }
    resumeReadAloud(index);
  }

  const advanceContinuation = useCallback(() => continuationNavigator.current?.advance(), []);
  const advancePassage = useCallback((position: number) => {
    if (!scrollToPassage.current) return;
    scrollToPassage.current(position,true);
    rememberPosition(position);
  }, [rememberPosition]);
  const autoScrollFinished = index >= passages.length - 1 && !continuationPending;
  const autoScrollRunning = !walkthroughVisible && ready && autoScrollEnabled && !readAloud && appActive &&
    screen === 'read' && isBooksActive && !readerMenuOpen && reportTarget === null && editing === null &&
    !dictionaryOpen && sharingId === null && selectedWord === null && !narrating && !touchingReader && !autoScrollFinished;
  useReaderAutoScroll({
    enabled:autoScrollRunning && textReady, seconds:autoScrollSeconds, position:index,
    interactionCount, advanceContinuation, advancePassage,
  });

  const returnToReader = useCallback(() => setScreen('read'), [setScreen]);
  const goBack = useCallback(() => router.back(), [router]);
  const {jump,selectChapter,previewChapterPosition,selectChapterPosition} = useReaderPositionNavigation({
    position:index, active:isBooksActive, session, scroll:scrollToPassage, rememberPosition,
    invalidateNarration, back:goBack, returnToReader,
  });
  const {installBook,showBookUpdate,confirmRemoveBook} = useBookEditionActions({
    catalog:bookCatalog, transfers:bookTransfers, appLanguage, t, freedStorage,
    openInstalled:book => openBook(book,true,true),
  });
  const searchPassages = useCallback((bookId: string, query: string) =>
    readText(bookId, reader => reader.search?.(query) ?? Promise.resolve([])), [readText]);

  function openBook(book: Book, justDownloaded = false, startReading = false, match?: PassageMatch) {
    if (!justDownloaded && bookTransfers.getSnapshot()?.id === book.id) return;
    if (!justDownloaded && !installedBooks[book.id]) {void installBook(book, startReading); return;}
    stopReadAloud();
    const {position:next,language:targetLanguage} = session.openBook(book,match?.id ?? lastByBook[book.id],match?.language ?? (isBhaktiBook(book.id) ? 'sa' : undefined));
    clearSelection();
    setImmersive(defaultImmersive);
    setScreen('read');
    if (startReading) {
      router.navigate(isBhaktiBook(book.id) ? '/bhakti/reader' : '/reader');
      if (runtimeAvailable && modelInstalled(voiceSelections[targetLanguage].model)) {
        if (autoScrollEnabled) {
          setAutoScrollEnabled(false);
        }
        armReadAloud();
      } else {
        const passage = book.passages.at(next);
        if (passage) requestVoice(passage,book.id,targetLanguage);
      }
    } else {
      router.push(isBhaktiBook(book.id) ? '/bhakti/reader' : '/reader');
    }
    offerWalkthrough();
    savePreference('active-book', book.id);
  }
  const localChapter = useCallback((title:string) => localizeChapterTitle(title,appLanguage,t), [appLanguage,t]);
  const chapterItems = useMemo(() => chapters.map(c => ({
    key: String(c.number), title: localChapter(c.title), detail: c.detail ? localizeChapterDetail(c.detail,appLanguage,t) : `${t("CHAPTER")} ${String(c.number).padStart(2, '0')}`,
    progress: (() => {
      const range = passages.chapterRange(c.number);
      const saved = passages.indexOfId(chapterPositions[c.number]);
      const at = range && saved >= range.first && saved < range.first + range.count ? saved - range.first + 1 : 0;
      const total = range?.count ?? 0;
      const result = activeBook.progressUnit === 'verse'
        ? chapterReadingProgress(gitaPassages, c.number, chapterPositions[c.number], 'verse')
        : {percent:total ? Math.round(at / total * 100) : 0, label:at ? `Passage ${at} of ${total}` : `Not started · ${total} passages`};
      return {...result,label:localizeChapterProgress(result.label,appLanguage,activeBook.progressUnit,t)};
    })(),
    idx: (() => {
      const range = passages.chapterRange(c.number);
      const saved = passages.indexOfId(chapterPositions[c.number]);
      return range ? (saved >= range.first && saved < range.first + range.count ? saved : range.first) : -1;
    })(),
  })), [chapters, passages, chapterPositions, activeBook.progressUnit, appLanguage, localChapter, t]);
  const useBookImages = background === 'images';
  const currentBackground = imageForChapter(activeBook.id,passages.at(index)?.chapter ?? 1);
  const musicRequested = musicEnabled && (readingOpen || playThroughoutApp);
  const toggleReadingMusic = useCallback(() => {
    cancelPendingLanguageTap();
    if (previewMusic) setPreviewMusic(null);
    if (musicFailed && musicRequested) {retryMusic(); return;}
    setMusicOverride(musicRequested ? 'paused' : readingOpen ? 'reader' : 'app');
    if (musicRequested) {
      pauseMusic();
      setMusicError(false);
    }
  }, [cancelPendingLanguageTap, previewMusic, setPreviewMusic, musicFailed, musicRequested, retryMusic, readingOpen, pauseMusic, setMusicError, setMusicOverride]);
  const musicActionLabel = musicFailed && musicRequested ? t("Music unavailable. Tap to retry")
    : musicRequested ? (t("Pause music")) : (t("Play music"));
  const musicControlState = useMemo(() => ({
    label:musicActionLabel, disabled:!ready, loading:waitingForMusic,
    failed:musicFailed && musicRequested, playing:musicRequested, toggle:toggleReadingMusic,
  }), [musicActionLabel, ready, waitingForMusic, musicFailed, musicRequested, toggleReadingMusic]);
  const hideTabs = screen==='read' && ((isBooksActive && (Platform.OS!=='web' || immersive || readerMenuOpen)) || (Platform.OS!=='web' && (pathname.endsWith('/note-editor') || pathname.endsWith('/dictionary-sheet'))));
  useLayoutEffect(() => {
    const current = tabStore.getSnapshot();
    if (current.hideTabs !== hideTabs) tabStore.update({...current,hideTabs});
  }, [hideTabs,tabStore]);
  if (!ready) return <View style={styles.loading}><ActivityIndicator color={colors.accent}/></View>;
  const profileTitle = t("Profile");
  function switchReadingLanguage() {
    cancelPendingLanguageTap();
    clearSelection();
    resetWordTap();
    const next=activeBook.languages[(activeBook.languages.indexOf(language)+1)%activeBook.languages.length];
    if (next !== language) invalidateNarration();
    session.setLanguage(next);
    void setting('language',next);
  }
  function toggleReaderNarration() {
    cancelPendingLanguageTap();
    if (narrationError) {
      Alert.alert(t("Read-aloud could not start"), t("Please try again."), [
        {text:t("Close"),style:'cancel'},
        {text:t("Try again"),onPress:() => toggleReadAloud(true)},
      ]);
    } else if (readAloudRef.current) pauseReadAloud();
    else toggleReadAloud(true);
  }
  // Reserve the native back button, chapter button, header margins and a 16-point gap.
  const compactReaderControls=width-insets.left-insets.right < 48+44+languageControlWidth+44*3+8*3+32+16;
  const narrationUnavailable=!windowRows[index];
  const narrationLoading=readAloud && narrationPreparing;
  const narrationActionLabel=narrationError ? (t("Read-aloud error. Tap to retry")) : narrationLoading ? (t("Preparing read-aloud. Tap to cancel")) : readAloud ? t("Pause read aloud") : t("Play read aloud");
  const bookActions: ReaderHeaderState['bookActions'] = [
            {id:'like',title:Object.hasOwn(saved,currentPassage.id) ? (t("Unlike this verse")) : (t("Like this verse")),state:Object.hasOwn(saved,currentPassage.id)?'on':'off'},
            {id:'note',title:notes[currentPassage.id] ? (t("Edit note")) : (t("Write a note"))},
            ...(translationReportsEnabled && currentText?.[language] ? [{ id:'report', title:t("Report a translation issue") }] : []),
            {id:'saved',title:t("Saved verses and notes")},
            {id:'images',title:translateUiVariant(t, "Chapter images", "chapter settings")},
            {id:'shuffle',title:t("Shuffle images")},
            {id:'settings',title:profileTitle},
          ];
  const headerState: ReaderHeaderState = {
    compact:compactReaderControls, title:t(activeBook.title), language, prayer:isBhaktiBook(activeBook.id), menuOpen:readerMenuOpen,
    narrationLabel:narrationActionLabel, narrationError, narrationLoading, narrationUnavailable, readAloud,
    showChapters:() => { cancelPendingLanguageTap(); router.push(pathname.startsWith('/bhakti') ? '/bhakti/chapters' : '/chapters'); },
    switchLanguage:switchReadingLanguage, measureLanguage:setLanguageControlWidth,
    enterMenu:() => { cancelPendingLanguageTap(); setReaderMenuOpen(true); },
    exitMenu:() => setReaderMenuOpen(false),
    showWebAudioMenu:() => { cancelPendingLanguageTap(); setWebAudioMenuOpen(true); },
    toggleNarration:toggleReaderNarration,
    audioActions:[
      {id:'music',title:musicActionLabel,attributes:{disabled:!ready}},
      {id:'narration',title:narrationActionLabel,attributes:{disabled:narrationUnavailable}},
    ],
    onAudioAction(id) {
      setReaderMenuOpen(false);
      if (id === 'music') toggleReadingMusic();
      else if (id === 'narration') toggleReaderNarration();
    },
    bookActions,
    onBookAction(id) {
      setReaderMenuOpen(false);
      if (id==='like') void toggle(currentPassage.id);
      else if (id==='note') openNote(currentPassage.id);
      else if (id==='report') openTranslationReport();
      else if (id==='saved') {savedFromReaderMenu.current=false; setScreen('saved'); router.push(pathname.startsWith('/bhakti') ? '/bhakti/saved' : '/saved');}
      else if (id==='images') openChapterImages(null);
      else if (id==='shuffle') shuffleChapterImages(activeBook,passages.at(index)?.chapter);
      else if (id==='settings') router.navigate('/settings');
    },
  };
  function dismissSignInPrompt() {
    const now = Date.now();
    setLastSignInPrompt(now);
    void setting('sign-in-prompt-last-shown', String(now)).catch(() => {});
  }

  const offerSignInPrompt = ready && profileLoaded && !profile && appActive
    && foregroundTime - lastSignInPrompt >= 14 * 24 * 60 * 60 * 1000
    && Platform.OS !== 'web' && accountEnabled && readingSyncAvailable;
  const libraryActions: BookLibraryActions = {
    activate:activateBooks, localChapter, lastByBook,
    syncPrompt:offerSignInPrompt ? {dismiss:dismissSignInPrompt, signIn:() => {dismissSignInPrompt(); openSettingsPage('account');}} : null,
    openBook, openPassage:(book, match) => openBook(book, false, false, match), searchPassages, openBookInfo, showBookUpdate,
  };
  const savedItems = () => [...new Set([...Object.keys(saved), ...Object.keys(notes)])]
    .map(id => passages.indexOfId(id)).filter(position => position >= 0).sort((a, b) => a - b)
    .map(idx => {
      const passage = passages.at(idx)!;
      return {key:passage.id, title:(savedText[passage.id]?.[language] ?? passage[language]) || passage.label,
        detail:notes[passage.id] || passage.label, idx};
    });
  const viewport: ReaderViewportState = {
    attachScroll, passages, viewportKey:`${activeBook.id}-${readerHeight}-${width}`, pageHeight:readerHeight,
    scrollEnabled:sharingId === null && !pinching && !chapterScrubbing, textWindow,
    scrolling:setScrollingPassages, commitPosition:rememberPosition,
    renderPassage:({item:metadata, index:rowIndex}) => {
      const text = windowRows[rowIndex];
      return <ReaderPassagePage item={text ? {...metadata,...text} : metadata} loading={!text}
        active={rowIndex===index} language={language} colors={colors} height={readerHeight}
        fontSize={fontSize} width={width} fontScale={fontScale} immersive={immersive} useBookImages={useBookImages}
        bookTextError={bookTextError} sharingId={sharingId} actionsHidden={scrollingPassages || chapterScrubbing}
        saved={Object.hasOwn(saved,metadata.id)} hasNote={!!notes[metadata.id]}
        registerContinuation={registerContinuation} onContinuationChange={onContinuationChange}
        passageTouches={passageTouches} selectedWord={selectedWord} selectPassageWord={selectPassageWord}
        copySelection={copySelection} protectSelection={protectSelection} clearSelection={clearSelection}
        suppressPassageTap={suppressPassageTap} showWord={showWord} changeImmersive={changeImmersive}
        toggle={toggle} openNote={openNote} sharePassage={sharePassage}/>;
    },
    chapterControl:!immersive && (() => {
        const item=passages.at(index);
        if (!item) return null;
        const bounds=passages.chapterRange(item.chapter);
        if (!bounds) return null;
        const {first,count}=bounds;
        const reference=activeBook.id === GITA_BOOK_ID ? `${appLanguage === 'hi' ? t('Gita') : activeBook.shortTitle} ${item.chapter}.${item.label.replace(/^TEXTS?\s+/i, '')}` : `${localChapter(item.chapterTitle)} · ${appLanguage === 'hi' ? item.label.replace('PASSAGE',t('PASSAGE')) : item.label.toLowerCase()}`;
        const referenceLabel=activeBook.id === GITA_BOOK_ID ? `${activeBook.title}, chapter ${item.chapter}, ${item.label}` : `${activeBook.title}, ${item.chapterTitle}, ${item.label}`;
        return <ChapterScrubber current={index-first} count={count} bottom={Math.max(24,insets.bottom+12)+(Platform.OS === 'web' ? 0 : Math.max(insets.bottom,16))-12} light={useBookImages} active={chapterScrubbing} label={t("Chapter position")} reference={reference} referenceLabel={referenceLabel} hint={t("Touch and drag to change passage.")} referenceStyle={[styles.reference,useBookImages && styles.imageReference,{textAlign:'center'}]} onActiveChange={active => {if (active) {cancelPendingLanguageTap(); clearSelection(); resetWordTap();} setChapterScrubbing(active);}} onPreview={position => previewChapterPosition(first+position)} onSelect={position => selectChapterPosition(first+position)}/>;
      })(),
  };
  const readerScene: ReaderSceneState = {
    activate:activateReader, immersive, chapterScrubbing, touchHandlers:surfaceTouches,
    attachView:readerView, onHeight:setReaderHeight,
    background:useBookImages && activeImages.length ? currentBackground?.source : undefined,
    imageFilters, imageKey:`${width}-${readerHeight}`,
    countdown:!immersive && !readAloud && autoScrollEnabled ? {
      key:`${index}-${interactionCount}-${autoScrollSeconds}-${autoScrollRunning}`,
      seconds:autoScrollSeconds, active:autoScrollRunning, finished:autoScrollFinished,
    } : null,
    walkthrough:{
      visible:readingOpen && walkthroughVisible && walkthroughSheetOpen,
      walkthroughStep, walkthroughSaving, onStepChange:setWalkthroughStep, finishWalkthrough,
      onDismiss:() => {if (readingOpen) void finishWalkthrough();},
    },
    shuffleMessage:isBooksActive && !readerMenuOpen ? shuffleMessage : '',
    report:isBooksActive && reportTarget ? {
      reference:reportTarget.reference, onClose:() => setReportTarget(null), onSend:sendTranslationReport,
    } : null,
    webAudioMenu:webAudioMenuOpen ? {
      close:() => setWebAudioMenuOpen(false), actions:[
        {label:musicActionLabel, disabled:!ready, run:toggleReadingMusic},
        {label:narrationActionLabel, disabled:narrationUnavailable, run:toggleReaderNarration},
      ],
    } : null,
    webBookMenu:Platform.OS === 'web' && readerMenuOpen ? {
      title:t(activeBook.title), close:() => setReaderMenuOpen(false),
      actions:bookActions,
      run(id) {
        if (id === 'saved') {
          savedFromReaderMenu.current=true;
          setScreen('saved');
          router.push(pathname.startsWith('/bhakti') ? '/bhakti/saved' : '/saved');
        } else headerState.onBookAction(id);
      },
    } : null,
  };
  return (
      <MusicControlContext.Provider value={musicControlState}>
        <ReaderHeaderContext.Provider value={headerState}>
          <ReadingAccountProvider value={{profile,updateProfile,readingSyncEnabled,setReadingSync}}>
            <ReaderWalkthroughProvider value={walkthrough}>
            <ChapterImageNavigationProvider value={{openChapterImages}}>
            <ReadingVoiceProvider value={{backgroundPlaybackAvailable,stopReadAloud,runtimeAvailable,voiceSelections,
              updateVoiceSelections,downloadModel,previewVoice,beginPreview,downloadingModel,voiceDownload,cancelVoiceDownload,modelRevision,removeModel}}>
            <DownloadedResourcesProvider value={{resourceBytes:downloadedResourceBytes(),confirmRemoveBook,freedStorage,
              confirmRemoveDictionary,installDictionaryFromSettings,speechCacheBytes,setSpeechCacheBytes}}>
            <DictionaryContext.Provider value={dictionary}>
              <BookCatalogContext.Provider value={bookCatalog}>
                <BookTransfersContext.Provider value={bookTransfers}>
                  <BookLibraryContext.Provider value={libraryActions}>
                    <BookInformationContext.Provider value={{
                      bookInfo, clear:clearBookInfo,
                      onRemove:() => {if (bookInfo) confirmRemoveBook(bookInfo);},
                      removeLabel:bookInfo && installedBooks[bookInfo.id] ? freedStorage(installedBooks[bookInfo.id].bytes) : undefined,
                    }}>
                      <ChapterNavigationContext.Provider value={{items:chapterItems, onSelect:selectChapter}}>
                        <SavedPassagesContext.Provider value={{items:savedItems, onSelect:jump, activate:activateSaved}}>
                            <VoiceDownloadNoticeContext.Provider value={{progress:voiceDownload, cancel:cancelVoiceDownload}}>
                              <ReaderSceneContext.Provider value={readerScene}>
                                <ReaderViewportContext.Provider value={viewport}>{children}</ReaderViewportContext.Provider>
                              </ReaderSceneContext.Provider>
                            </VoiceDownloadNoticeContext.Provider>
                        </SavedPassagesContext.Provider>
                      </ChapterNavigationContext.Provider>
                    </BookInformationContext.Provider>
                  </BookLibraryContext.Provider>
                </BookTransfersContext.Provider>
              </BookCatalogContext.Provider>
            </DictionaryContext.Provider>
            </DownloadedResourcesProvider>
            </ReadingVoiceProvider>
            </ChapterImageNavigationProvider>
            </ReaderWalkthroughProvider>
          </ReadingAccountProvider>
        </ReaderHeaderContext.Provider>
      </MusicControlContext.Provider>
  );
}
const createStyles = (colors: Palette) => StyleSheet.create({loading:{flex:1,justifyContent:'center',backgroundColor:colors.paper},imageReference:{color:'#ffffff'},reference:{fontSize:14,color:colors.muted},});
