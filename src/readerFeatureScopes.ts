import { createFeatureScope } from './featureScope';
import type { AccountSession } from './accountSession';
import type { Book } from './book';
import type { VoiceModel, VoiceSelections } from './speech/models';
import type { VoiceDownloadResult } from './speech/voiceDownloadState';

type ReadingAccountState = {
    updateProfile: (session: Pick<AccountSession, "email" | "name" | "userId"> | null) => void;
    readingSyncEnabled: boolean;
    setReadingSync: (value: boolean) => Promise<void>;
    profile: Pick<AccountSession, "email" | "name" | "userId"> | null;
};
export const {Provider:ReadingAccountProvider, useStateSlice:useReadingAccountState} = createFeatureScope<ReadingAccountState>('ReadingAccount');

type ReadingVoiceState = {
    backgroundPlaybackAvailable: boolean;
    stopReadAloud: () => void;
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
    removeModel(model:VoiceModel):Promise<void>;
};
export const {Provider:ReadingVoiceProvider, useStateSlice:useReadingVoiceState} = createFeatureScope<ReadingVoiceState>('ReadingVoice');

type DownloadedResourcesState = {
    confirmRemoveBook: (book:Book)=>void;
    freedStorage: (bytes:number)=>string;
    confirmRemoveDictionary: ()=>void;
    speechCacheBytes: number;
    setSpeechCacheBytes: (bytes:number)=>void;
    resourceBytes:number;
    installDictionaryFromSettings():Promise<void>;
};
export const {Provider:DownloadedResourcesProvider, useStateSlice:useDownloadedResourcesState} = createFeatureScope<DownloadedResourcesState>('DownloadedResources');

type ChapterImageNavigationState = {
    openChapterImages(origin:"reading" | null):void;
};
export const {Provider:ChapterImageNavigationProvider, useStateSlice:useChapterImageNavigationState} = createFeatureScope<ChapterImageNavigationState>('ChapterImageNavigation');

