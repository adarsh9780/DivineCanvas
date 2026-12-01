import { Directory, File, Paths } from 'expo-file-system';
import { importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';
import { verifyDictionaryIndex, lookupDictionaryIndex, type DictionaryIdentity, type DictionaryLookupTerms } from './dictionaryIndex';

export type DictionaryAsset = DictionaryIdentity & {
  bytes: number;
  sha256: string;
  lookupTerms: DictionaryLookupTerms;
} & ({url:string; assetId?:never} | {assetId:number; url?:never});

function directory() { return new Directory(Paths.document, 'dictionary-indexes'); }

export function dictionaryIndexFile(asset: DictionaryAsset) {
  return new File(directory(), `${asset.id}-${asset.sha256}.db`);
}

export async function installDictionaryIndex(asset: DictionaryAsset, progress?: (fraction: number) => void) {
  const target = dictionaryIndexFile(asset);
  if (target.size === asset.bytes) return;
  const root = directory();
  root.create({idempotent:true, intermediates:true});
  const stagingName = `${target.name}.partial`;
  const staging = new File(root, stagingName);
  try {
    if (staging.exists) staging.delete();
    if (asset.assetId !== undefined) {
      await importDatabaseFromAssetAsync(stagingName, {assetId:asset.assetId}, root.uri);
    } else {
      const task = File.createDownloadTask(asset.url, staging, {
        onProgress: ({bytesWritten}) => progress?.(Math.min(1, bytesWritten / asset.bytes)),
      });
      if (!await task.downloadAsync()) throw new Error('Dictionary download was canceled.');
    }
    if (staging.size !== asset.bytes || await staging.digest('SHA-256') !== asset.sha256)
      throw new Error('The dictionary checksum did not match.');
    const database = await openDatabaseAsync(stagingName, {useNewConnection:true}, root.uri);
    try { await verifyDictionaryIndex(database, asset); }
    finally { await database.closeAsync(); }
    if (target.exists) target.delete();
    await staging.move(target);
  } finally {
    const partial = new File(root, stagingName);
    try { if (partial.exists) partial.delete(); } catch { /* Preserve the original download result. */ }
  }
}

export async function lookupInstalledDictionary(asset: DictionaryAsset, word: string) {
  const file = dictionaryIndexFile(asset);
  if (file.size !== asset.bytes) throw new Error('Dictionary has not been downloaded.');
  const database = await openDatabaseAsync(file.name, {useNewConnection:true}, file.parentDirectory.uri);
  try { return await lookupDictionaryIndex(database, word, asset.lookupTerms); }
  finally { await database.closeAsync(); }
}
