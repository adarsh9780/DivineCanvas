import { createContext, createElement, useContext, useLayoutEffect, useState, type PropsWithChildren, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { createFeatureStore, type FeatureStore } from './featureStore';
import { useStoreSelector } from './useStoreSelector';
import type { Filters } from 'react-native-svg/filter-image';
import type { AccountSession } from './accountSession';
import type { Book } from './book';
import type { ChapterImageOverrides } from './chapterBackgrounds';
import type { MusicTrack } from './musicLibrary';
import type { SettingsPage } from './profileNavigation';
import type { Background, ColorTheme } from './readingAppearance';
import type { VoiceModel, VoiceSelections } from './speech/models';
import type { VoiceDownloadResult } from './speech/voiceDownloadState';
import type { ProfileNavigation } from './useProfileNavigation';

export type ProfileState = {
  navigation:ProfileNavigation;
  resourceBytes:number;
  profile:Pick<AccountSession,'name'|'email'> | null;
  "account": {
    updateProfile: (session: Pick<AccountSession, "email" | "name" | "userId"> | null) => void;
    readingSyncEnabled: boolean;
    setReadingSync: (value: boolean) => Promise<void>;
    onSaved: () => void;
  };
  "menu": {
    openSettingsPage: (page: Exclude<SettingsPage, "menu">) => void;
  };
  "walkthroughs": {
    walkthroughSaving: boolean;
    resetWalkthrough: (kind: "reader" | "prashnavali") => Promise<void>;
  };
  "dictionary": {
    freedStorage: (bytes:number)=>string;
    installDictionaryFromSettings: ()=>Promise<void>;
  };
  "downloads": {
    runtimeAvailable: boolean;
    voiceSelections: VoiceSelections;
    removeModel: (model:VoiceModel)=>Promise<void>;
    voiceDownload: number | null;
    confirmRemoveBook: (book:Book)=>void;
    downloadedMusic: Record<string,boolean>;
    deleteMusic: (track:MusicTrack)=>void;
    freedStorage: (bytes:number)=>string;
    confirmRemoveDictionary: ()=>void;
    speechCacheBytes: number;
    setSpeechCacheBytes: (bytes:number)=>void;
  };
  "playback": {
    backgroundPlaybackAvailable: boolean;
    backgroundReadingAudio: boolean;
    setBackgroundReadingAudio: (value: boolean) => void;
    autoScrollEnabled: boolean;
    stopReadAloud: () => void;
    setAutoScrollEnabled: (value: boolean) => void;
    autoScrollSeconds: number;
    setAutoScrollSeconds: (value: number) => void;
    runtimeAvailable: boolean;
    voiceSelections: VoiceSelections;
    updateVoiceSelections: (next: VoiceSelections) => void;
    downloadModel: (model: VoiceModel, quiet?: boolean) => Promise<VoiceDownloadResult>;
    previewVoice: (model: VoiceModel, lang: "en" | "hi" | "sa", text: string, voiceId: string) => Promise<import("./speech/engine").GeneratedSpeech>;
    beginPreview: (model: VoiceModel) => (() => void) | undefined;
    downloadingModel: VoiceModel | null;
    voiceDownload: number | null;
    cancelVoiceDownload: () => void;
    modelRevision: number;
  };
  "music": {
    musicDragging: boolean;
    musicDefaultEnabled: boolean;
    setMusicDefaultEnabled: (value: boolean) => void;
    musicEverywhere: boolean;
    setMusicEverywhere: (value: boolean) => void;
    musicVolume: number;
    setMusicVolume: (value: number, persist?: boolean) => void;
    shuffleMusic: () => void;
    musicQueue: string[];
    musicOrder: string[];
    downloadedMusic: Record<string, boolean>;
    musicDownloads: Record<string, number>;
    musicExcluded: string[];
    selectMusic: (track: MusicTrack) => void;
    musicRowLayouts: RefObject<Record<string, { y: number; height: number; }>>;
    dropMusic: (id: string, dy: number) => void;
    reorderMusic: (id: string, direction: -1 | 1) => void;
    setMusicDragging: Dispatch<SetStateAction<boolean>>;
    previewMusic: string | null;
    setPreviewMusic: (id: string | null) => void;
    setPreviewState: Dispatch<SetStateAction<{ id: string; scope: string; } | null>>;
    previewScope: string;
    installMusic: (track: MusicTrack) => Promise<void>;
  };
  "chapter-select": {
    chapterSearch: string;
    setChapterSearch: Dispatch<SetStateAction<string>>;
    pickerBook: Book;
    pickerChapter: number;
    setPickerChapter: Dispatch<SetStateAction<number>>;
    closeSettingsPage: () => void;
    localChapter: (title: string) => string;
  };
  "chapter-images": {
    pickerBook: Book;
    imagePickerReturn: "reading" | null;
    books: Book[];
    pickerBookId: string;
    setPickerBookId: Dispatch<SetStateAction<string>>;
    setPickerChapter: Dispatch<SetStateAction<number>>;
    setShuffleMessage: Dispatch<SetStateAction<string>>;
    setChapterSearch: Dispatch<SetStateAction<string>>;
    openSettingsPage: (page: Exclude<SettingsPage, "menu">) => void;
    pickerChapter: number;
    localChapter: (title: string) => string;
    pickerBackground?: import("./bookBackgrounds").BookImage;
    chapterOverrides: ChapterImageOverrides;
    updateChapterImage: (id: string | null) => void;
    bookImages: (import("./bookBackgrounds").BookImage | { id: string; source: { uri: string; }; thumbnail: { uri: string; }; })[];
    shuffleChapterImages: (book: Book, preferredChapter?: number) => void;
    shuffleMessage: string;
  };
  "reading": {
    defaultImmersive: boolean;
    chooseDefaultImmersive: (value:boolean) => void;
    fontSize: 22 | 32 | 26;
    chooseFontSize: (value:22 | 32 | 26) => void;
    background: Background;
    chooseBackground: (value:Background) => void;
    colorTheme: "paper" | "white" | "sage" | "night";
    openChapterImages: (origin: "reading" | null) => void;
    imageTone: "color" | "monochrome";
    imageBlur: number;
    currentBackground: import("./bookBackgrounds").BookImage | { id: string; source: { uri: string; }; thumbnail: { uri: string; }; } | undefined;
    imageFilters: Filters;
    chooseImageTone: (value:"color" | "monochrome") => void;
    setImageBlur: Dispatch<SetStateAction<number>>;
    commitImageBlur: (value:number) => void;
    bookImages: (import("./bookBackgrounds").BookImage | { id: string; source: { uri: string; }; thumbnail: { uri: string; }; })[];
    selectedImages: string[];
    toggleImage: (id: string) => void;
    addingImages: boolean;
    addImages: () => Promise<void>;
  };
  "appearance": {
    colorTheme: ColorTheme;
    chooseTheme: (value:ColorTheme) => void;
  };
};
const ProfileStateContext = createContext<FeatureStore<ProfileState> | null>(null);

export function ProfileStateProvider({value, children}: PropsWithChildren<{value:ProfileState}>) {
  const [store] = useState(() => createFeatureStore(value));
  useLayoutEffect(() => store.update(value), [store, value]);
  return createElement(ProfileStateContext.Provider, {value:store}, children);
}

export function useProfileState<T>(select: (state:ProfileState) => T, equal?: (a:T,b:T)=>boolean) {
  const store = useContext(ProfileStateContext);
  if (!store) throw new Error('Missing Profile state');
  return useStoreSelector(store, select, equal);
}

export function useProfilePanel<Key extends keyof ProfileState>(key:Key) {
  return useProfileState(state => state[key], (previous, next) => {
    if (Object.is(previous, next)) return true;
    if (!previous || !next || typeof previous !== 'object' || typeof next !== 'object') return false;
    const fields = Object.entries(previous);
    return fields.length === Object.keys(next).length && fields.every(([key, value]) =>
      Object.hasOwn(next, key) && Object.is(value, Reflect.get(next, key)),
    );
  });
}
