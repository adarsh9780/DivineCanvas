import type { DictionaryRepository, OfflineDictionary } from './dictionaryRepository';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { dictionaryIndexFile, installDictionaryIndex, lookupInstalledDictionary, type DictionaryAsset } from './dictionaryAsset';
import { wordnetPreviewAssetId } from './dictionaryPreview';
import { englishLookupTerms } from './dictionaryTerms';
import { findMeanings, validateArchive } from './dictionaryEngine';

const SOURCES = [
  'https://en-word.net/static/english-wordnet-2025-json.zip',
  'https://raw.githubusercontent.com/adarsh9780/DivineCanvas/main/resources/dictionary/english-wordnet-2025-json.zip',
];
const ZIP_BYTES = 9_986_555;
const configuredURL = process.env.EXPO_PUBLIC_WORDNET_SQLITE_URL;
const distribution = configuredURL?.startsWith('https://') ? {url:configuredURL}
  : wordnetPreviewAssetId !== undefined ? {assetId:wordnetPreviewAssetId} : undefined;
const sqliteAsset: DictionaryAsset | undefined = distribution ? {
  ...distribution, id:'wordnet-2025', sourceLanguage:'en', targetLanguage:'en',
  bytes:20193280, sha256:'f25d18686fc226416f4985a255e2692e262f1b42bf618422c397f846900223fc',
  lookupTerms:englishLookupTerms,
} : undefined;
export const DICTIONARY_DOWNLOAD_BYTES = sqliteAsset?.bytes ?? ZIP_BYTES;
function dictionaryFile() { return new File(Paths.document, 'english-wordnet-2025.zip'); }
let downloading = false;
function indexedDictionaryAvailable() {
  return Platform.OS !== 'web' && !!sqliteAsset && dictionaryIndexFile(sqliteAsset).size === sqliteAsset.bytes;
}
export function dictionaryAvailable() {
  return Platform.OS !== 'web' && (indexedDictionaryAvailable() || dictionaryFile().exists);
}
export function dictionaryUpgradeAvailable() {
  return Platform.OS !== 'web' && !!sqliteAsset && !indexedDictionaryAvailable() && dictionaryFile().exists;
}
export function installedDictionaryBytes() {
  if (Platform.OS === 'web') return 0;
  return (dictionaryFile().size ?? 0) + (sqliteAsset ? dictionaryIndexFile(sqliteAsset).size ?? 0 : 0);
}
export function removeDictionary() {
  if (downloading) throw new Error('Wait for the dictionary download to finish.');
  if (sqliteAsset) {
    const index = dictionaryIndexFile(sqliteAsset);
    if (index.exists) index.delete();
  }
  const file = dictionaryFile();
  if (file.exists) file.delete();
}
export async function downloadDictionary(onProgress?: (fraction: number) => void) {
  if (Platform.OS === 'web') throw new Error('Dictionary downloads are available in the mobile app.');
  if (downloading) throw new Error('A dictionary download is already in progress.');
  downloading = true;
  const temp = new File(Paths.document, 'english-wordnet-download.tmp');
  try {
    if (sqliteAsset) {
      await installDictionaryIndex(sqliteAsset, onProgress);
      const legacy = dictionaryFile();
      try { if (legacy.exists) legacy.delete(); } catch { /* The new edition is already installed. */ }
      onProgress?.(1);
      return;
    }
    if (temp.exists) temp.delete();
    let lastError: unknown;
    let valid = false;
    for (const source of SOURCES) {
      try {
        if (temp.exists) temp.delete();
        onProgress?.(0);
        const task = File.createDownloadTask(source, temp, {onProgress: ({bytesWritten, totalBytes}) => onProgress?.(Math.min(1, bytesWritten / (totalBytes > 0 ? totalBytes : DICTIONARY_DOWNLOAD_BYTES)))});
        const downloaded = await task.downloadAsync();
        if (!downloaded) throw new Error('Dictionary download was cancelled.');
        validateArchive(await temp.bytes());
        valid = true;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!valid) throw lastError;
    const destination = dictionaryFile();
    if (destination.exists) destination.delete();
    await temp.move(destination);
  } catch (error) {
    if (temp.exists) temp.delete();
    throw error;
  } finally {
    downloading = false;
  }
}
export async function lookupWord(word: string) {
  if (sqliteAsset && indexedDictionaryAvailable()) return lookupInstalledDictionary(sqliteAsset, word);
  const file = dictionaryFile();
  if (!file.exists) throw new Error('Dictionary has not been downloaded.');
  const bytes = await file.bytes();
  return findMeanings(bytes, word);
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
