import { createFeatureScope } from './featureScope';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import type { Filters } from 'react-native-svg/filter-image';
import { saveAppSetting, writeAppDatabase } from './appDatabase';
import { gitaImages } from './bookBackgrounds';
import { chapterBackground, chapterImageKey, parseChapterImageOverrides, parseBookImageSeeds, shuffledBookSeed, clearBookImageOverrides, type BookImageSeeds, type ChapterImageOverrides } from './chapterBackgrounds';
import { GITA_BOOK_ID, type Book } from './book';
import { parseAppearance, type Background, type ColorTheme, type ReadingFontSize } from './readingAppearance';

function newImageId() { return `user-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }
function newImageSeed() { return Math.floor(Math.random() * 4294967295) || 1; }

type UploadedImage = {id: string; filename: string; thumbFilename?: string};
export function useReadingAppearance({setColorTheme, enqueuePreference, savePreference, appLanguage, t}: {
  setColorTheme(value:ColorTheme):void;
  enqueuePreference(write:()=>Promise<unknown>):void;
  savePreference(key:string,value:string):void;
  appLanguage:string;
  t(text:string):string;
}) {
  const [background, setBackground] = useState<Background>('images');
  const [defaultImmersive, setDefaultImmersive] = useState(false);
  const [imageSeed, setImageSeed] = useState(1);
  const [chapterOverrides,setChapterOverrides] = useState<ChapterImageOverrides>({});
  const [bookImageSeeds,setBookImageSeeds] = useState<BookImageSeeds>({});
  const [shuffleMessage,setShuffleMessage] = useState('');
  const shuffleMessageTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(() => () => {if (shuffleMessageTimer.current) clearTimeout(shuffleMessageTimer.current);},[]);
  const [pickerBookId,setPickerBookId] = useState(GITA_BOOK_ID);
  const [pickerChapter,setPickerChapter] = useState(1);
  const [chapterSearch,setChapterSearch] = useState('');
  const [imagePickerReturn,setImagePickerReturn] = useState<'reading'|null>(null);
  const [selectedImages, setSelectedImages] = useState<string[]>(() => gitaImages.map(image => image.id));
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [addingImages, setAddingImages] = useState(false);
  const [imageTone, setImageTone] = useState<'color' | 'monochrome'>('color');
  const [imageBlur, setImageBlur] = useState(0);
  const imageFilters = useMemo<Filters>(() => {
    const filters: Filters = [];
    if (imageTone === 'monochrome') filters.push({name:'feColorMatrix',type:'saturate',values:[0]});
    if (imageBlur > 0) filters.push({name:'feGaussianBlur',stdDeviation:imageBlur});
    return filters;
  }, [imageTone, imageBlur]);
  const [fontSize, setFontSize] = useState<ReadingFontSize>(26);
  const bookImages = useMemo(() => [...gitaImages, ...uploadedImages.map(image => ({id:image.id, source:{uri:new File(Paths.document, 'book-backgrounds', image.filename).uri}, thumbnail:{uri:new File(Paths.document, 'book-backgrounds', image.thumbFilename ?? image.filename).uri}}))], [uploadedImages]);
  // The selected pool and uploaded photos are shared by all books.
  const activeImages = useMemo(() => bookImages.filter(image => selectedImages.includes(image.id)), [bookImages, selectedImages]);
  const hydrateAppearance = useCallback(async (values:Readonly<Record<string,string|undefined>>) => {
    setDefaultImmersive(values['default-fullscreen'] === 'true');
    const appearance = parseAppearance(values.background, values['font-size'], values['color-theme']);
    setBackground(appearance.background); setFontSize(appearance.fontSize); setColorTheme(appearance.colorTheme);
    if (values['image-tone'] === 'color' || values['image-tone'] === 'monochrome') setImageTone(values['image-tone']);
    const savedBlur = values['image-blur'] === undefined ? NaN : Number(values['image-blur']);
    if (Number.isInteger(savedBlur) && savedBlur >= 0 && savedBlur <= 8) setImageBlur(savedBlur);
    if (values['chapter-background-overrides']) setChapterOverrides(parseChapterImageOverrides(values['chapter-background-overrides']));
    if (values['chapter-background-seeds']) setBookImageSeeds(parseBookImageSeeds(values['chapter-background-seeds']));
    if (values['gita-backgrounds']) {
      try {
        const data = JSON.parse(values['gita-backgrounds']) as {seed?: unknown; selected?: unknown; uploaded?: unknown};
        const uploads: UploadedImage[] = Array.isArray(data.uploaded) ? data.uploaded.filter((image): image is UploadedImage => !!image && typeof image.id === 'string' && typeof image.filename === 'string' && /^[a-zA-Z0-9._-]+$/.test(image.filename) && Platform.OS !== 'web' && new File(Paths.document, 'book-backgrounds', image.filename).exists).map(image => ({id:image.id, filename:image.filename, thumbFilename:typeof image.thumbFilename === 'string' && /^[a-zA-Z0-9._-]+$/.test(image.thumbFilename) && new File(Paths.document, 'book-backgrounds', image.thumbFilename).exists ? image.thumbFilename : undefined})) : [];
        const valid = new Set([...gitaImages.map(image => image.id), ...uploads.map(image => image.id)]);
        const selected = Array.isArray(data.selected) ? data.selected.filter((id): id is string => typeof id === 'string' && valid.has(id)) : [];
        if (typeof data.seed === 'number' && Number.isFinite(data.seed)) setImageSeed(data.seed);
        setUploadedImages(uploads);
        if (selected.length) setSelectedImages(selected);
      } catch { /* Reset invalid image preferences to the bundled collection. */ }
    } else {
      const seed = newImageSeed();
      setImageSeed(seed);
      await saveAppSetting('gita-backgrounds', JSON.stringify({seed, selected:gitaImages.map(image => image.id), uploaded:[]}));
    }
  }, [setColorTheme]);

  const imageForChapter = useCallback((bookId:string, chapter:number) =>
    chapterBackground(bookImages,activeImages,bookId,chapter,bookImageSeeds[bookId] ?? imageSeed,chapterOverrides),
  [bookImages, activeImages, bookImageSeeds, imageSeed, chapterOverrides]);

  const chooseBackground = useCallback((value:Background) => {
    setBackground(value);
    savePreference('background',value);
  }, [savePreference]);
  const chooseTheme = useCallback((value:ColorTheme) => {
    setColorTheme(value);
    savePreference('color-theme',value);
    if (background !== 'images') chooseBackground(value);
  }, [background, chooseBackground, savePreference, setColorTheme]);
  const chooseFontSize = useCallback((value:ReadingFontSize) => {
    setFontSize(value);
    savePreference('font-size',String(value));
  }, [savePreference]);
  const chooseDefaultImmersive = useCallback((value:boolean) => {
    setDefaultImmersive(value);
    savePreference('default-fullscreen',String(value));
  }, [savePreference]);
  const chooseImageTone = useCallback((value:'color'|'monochrome') => {
    setImageTone(value);
    savePreference('image-tone',value);
  }, [savePreference]);
  const commitImageBlur = useCallback((value:number) => {
    setImageBlur(value);
    savePreference('image-blur',String(value));
  }, [savePreference]);

  const saveImagePreferences = useCallback((selected: string[], uploaded: UploadedImage[], seed=imageSeed) => {
    savePreference('gita-backgrounds', JSON.stringify({seed, selected, uploaded}));
  }, [imageSeed, savePreference]);
  const updateChapterImage = useCallback((id:string|null) => {
    const key=chapterImageKey(pickerBookId,pickerChapter);
    const next={...chapterOverrides};
    if (id===null) delete next[key]; else next[key]=id;
    setChapterOverrides(next); savePreference('chapter-background-overrides',JSON.stringify(next));
    if (id!==null && background!=='images') chooseBackground('images');
  }, [pickerBookId, pickerChapter, chapterOverrides, savePreference, background, chooseBackground]);
  const showShuffleMessage = useCallback((message:string) => {
    if (shuffleMessageTimer.current) clearTimeout(shuffleMessageTimer.current);
    setShuffleMessage(message); AccessibilityInfo.announceForAccessibility(message);
    shuffleMessageTimer.current=setTimeout(() => setShuffleMessage(''),3500);
  }, []);
  const shuffleChapterImages = useCallback((book:Book, preferredChapter?:number) => {
    const chapter=book.chapters.find(item => item.number===preferredChapter) ?? book.chapters[0];
    if (!chapter || !activeImages.length) return;
    const previous=bookImageSeeds[book.id] ?? imageSeed;
    const current=chapterBackground(bookImages,activeImages,book.id,chapter.number,previous,chapterOverrides);
    const seed=shuffledBookSeed(activeImages,previous,chapter.number,newImageSeed(),current?.id) ?? previous;
    const nextSeeds={...bookImageSeeds,[book.id]:seed};
    const nextOverrides=clearBookImageOverrides(chapterOverrides,book.id);
    // Persist the new order and cleared choices together, after earlier preference writes.
    enqueuePreference(async () => {
      await writeAppDatabase(db => db.runAsync('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?),(?,?)','chapter-background-seeds',JSON.stringify(nextSeeds),'chapter-background-overrides',JSON.stringify(nextOverrides)));
    });
    setBookImageSeeds(nextSeeds); setChapterOverrides(nextOverrides);
    showShuffleMessage(activeImages.length<2 ? (appLanguage==='hi'?'केवल एक चित्र चुना गया है।':'Only one image is selected.') : background!=='images' ? (appLanguage==='hi'?'चित्र बदल गए। देखने के लिए पृष्ठभूमि चित्र चालू करें।':'Images shuffled. Turn on image backgrounds to see them.') : (appLanguage==='hi'?`${t(book.title)} के सभी चित्र बदल दिए गए।`:`${t(book.title)} chapter images shuffled.`));
  }, [activeImages, bookImageSeeds, imageSeed, bookImages, chapterOverrides, enqueuePreference, showShuffleMessage, appLanguage, background, t]);
  const toggleImage = useCallback((id: string) => {
    const next = selectedImages.includes(id) ? selectedImages.filter(value => value !== id) : [...selectedImages, id];
    if (!next.length) { Alert.alert(t("Choose an image"), t("Keep at least one image selected.")); return; }
    setSelectedImages(next); saveImagePreferences(next, uploadedImages);
  }, [selectedImages, uploadedImages, saveImagePreferences, t]);
  const addImages = useCallback(async () => {
    if (addingImages) return;
    if (Platform.OS === 'web') { Alert.alert(t("Use the mobile app"), t("Adding your own images is available on iPhone and Android.")); return; }
    setAddingImages(true);
    const copied: File[] = [];
    try {
      const result = await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,quality:1});
      if (result.canceled) return;
      const directory = new Directory(Paths.document, 'book-backgrounds');
      directory.create({idempotent:true,intermediates:true});
      const additions: UploadedImage[] = [];
      for (const asset of result.assets) {
        const id = newImageId();
        // Bound dimensions while decoding, so high-resolution photos do not fill memory.
        const keepTransparency = asset.mimeType === 'image/png' || /\.png$/i.test(asset.fileName ?? '');
        const context = ImageManipulator.manipulate(asset.uri, {maxWidth:1920,maxHeight:1920});
        let fullUri: string;
        try {
          const rendered = await context.renderAsync();
          try { fullUri = (await rendered.saveAsync({compress:0.8,format:keepTransparency ? SaveFormat.PNG : SaveFormat.JPEG})).uri; }
          finally { rendered.release(); }
        } finally { context.release(); }
        const thumbContext = ImageManipulator.manipulate(fullUri, {maxWidth:240,maxHeight:360});
        let thumbUri: string;
        try {
          const rendered = await thumbContext.renderAsync();
          try { thumbUri = (await rendered.saveAsync({compress:0.75,format:keepTransparency ? SaveFormat.PNG : SaveFormat.JPEG})).uri; }
          finally { rendered.release(); }
        } finally { thumbContext.release(); }
        const extension = keepTransparency ? 'png' : 'jpg';
        const destination = new File(directory, `${id}.${extension}`);
        const thumbnail = new File(directory, `${id}-thumb.${extension}`);
        copied.push(destination); await new File(fullUri).copy(destination);
        copied.push(thumbnail); await new File(thumbUri).copy(thumbnail);
        additions.push({id, filename:destination.name, thumbFilename:thumbnail.name});
      }
      const nextUploaded = [...uploadedImages, ...additions];
      const nextSelected = [...selectedImages, ...additions.map(image => image.id)];
      setUploadedImages(nextUploaded); setSelectedImages(nextSelected); saveImagePreferences(nextSelected, nextUploaded);
    } catch {
      for (const file of copied) { try { if (file.exists) file.delete(); } catch { /* Ignore cleanup errors. */ } }
      Alert.alert(t("Could not add images"), t("Please try choosing your photos again."));
    } finally { setAddingImages(false); }
  }, [addingImages, uploadedImages, selectedImages, saveImagePreferences, t]);
  return {
    background, chooseBackground, chooseTheme, defaultImmersive, chooseDefaultImmersive, hydrateAppearance,
    fontSize, chooseFontSize, imageTone, chooseImageTone, imageBlur, setImageBlur, commitImageBlur, imageFilters,
    activeImages, bookImages, selectedImages, addingImages, toggleImage, addImages,
    pickerBookId, setPickerBookId, pickerChapter, setPickerChapter, chapterSearch, setChapterSearch,
    imagePickerReturn, setImagePickerReturn, chapterOverrides, updateChapterImage, imageForChapter,
    shuffleMessage, setShuffleMessage, shuffleChapterImages,
  };
}

export const {Provider:AppearanceProvider, useStateSlice:useAppearanceState} = createFeatureScope<ReturnType<typeof useReadingAppearance>>('Appearance');
