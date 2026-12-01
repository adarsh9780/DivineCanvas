import type { DictionaryRepository, OfflineDictionary } from './dictionaryRepository';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { dictionaryIndexFile, installDictionaryIndex, lookupInstalledDictionary, type DictionaryAsset } from './dictionaryAsset';
import { wordnetPreviewAssetId } from './dictionaryPreview';
import { englishLookupTerms } from './dictionaryTerms';
import { findMeanings } from './dictionaryEngine';

const WORDNET_URL = 'https://github.com/adarsh9780/DivineCanvas/releases/download/dictionary-wordnet-2025-v1/divinecanvas-wordnet-2025.db';
const configuredURL = process.env.EXPO_PUBLIC_WORDNET_SQLITE_URL;
const distribution = wordnetPreviewAssetId !== undefined ? {assetId:wordnetPreviewAssetId}
  : {url:configuredURL?.startsWith('https://') ? configuredURL : WORDNET_URL};
const sqliteAsset: DictionaryAsset = {
  ...distribution, id:'wordnet-2025', sourceLanguage:'en', targetLanguage:'en',
  bytes:20193280, sha256:'f25d18686fc226416f4985a255e2692e262f1b42bf618422c397f846900223fc',
  lookupTerms:englishLookupTerms,
};
export const DICTIONARY_DOWNLOAD_BYTES = sqliteAsset.bytes;
function dictionaryFile() { return new File(Paths.document, 'english-wordnet-2025.zip'); }
let downloading = false;
let dictionaryWork: Promise<unknown> = Promise.resolve();

function withDictionaryFiles<T>(operation: () => Promise<T> | T): Promise<T> {
  const result = dictionaryWork.then(operation);
  dictionaryWork = result.catch(() => {});
  return result;
}
function indexedDictionaryAvailable() {
  return Platform.OS !== 'web' && dictionaryIndexFile(sqliteAsset).size === sqliteAsset.bytes;
}
export function dictionaryAvailable() {
  return Platform.OS !== 'web' && (indexedDictionaryAvailable() || dictionaryFile().exists);
}
export function dictionaryUpgradeAvailable() {
  return Platform.OS !== 'web' && !indexedDictionaryAvailable() && dictionaryFile().exists;
}
export function installedDictionaryBytes() {
  if (Platform.OS === 'web') return 0;
  return (dictionaryFile().size ?? 0) + (dictionaryIndexFile(sqliteAsset).size ?? 0);
}
export async function removeDictionary() {
  if (downloading) throw new Error('Wait for the dictionary download to finish.');
  await withDictionaryFiles(() => {
    const index = dictionaryIndexFile(sqliteAsset);
    if (index.exists) index.delete();
    const file = dictionaryFile();
    if (file.exists) file.delete();
  });
}
export async function downloadDictionary(onProgress?: (fraction: number) => void) {
  if (Platform.OS === 'web') throw new Error('Dictionary downloads are available in the mobile app.');
  if (downloading) throw new Error('A dictionary download is already in progress.');
  downloading = true;
  try {
    await withDictionaryFiles(async () => {
      await installDictionaryIndex(sqliteAsset, onProgress);
      const legacy = dictionaryFile();
      try { if (legacy.exists) legacy.delete(); } catch { /* The new edition is already installed. */ }
    });
    onProgress?.(1);
  } finally {
    downloading = false;
  }
}
export function lookupWord(word: string) {
  return withDictionaryFiles(async () => {
    if (indexedDictionaryAvailable()) return lookupInstalledDictionary(sqliteAsset, word);
    const file = dictionaryFile();
    if (!file.exists) throw new Error('Dictionary has not been downloaded.');
    return findMeanings(await file.bytes(), word);
  });
}

const englishDictionary: OfflineDictionary = {
  downloadBytes: DICTIONARY_DOWNLOAD_BYTES,
  available: dictionaryAvailable,
  canUpgrade: dictionaryUpgradeAvailable,
  installedBytes: installedDictionaryBytes,
  install: downloadDictionary,
  remove: removeDictionary,
  lookup: lookupWord,
};

export const offlineDictionaryRepository: DictionaryRepository = {
  forPair: (source, target) => source === 'en' && target === 'en' ? englishDictionary : undefined,
};
