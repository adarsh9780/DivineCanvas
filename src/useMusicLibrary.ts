import { useCallback, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { DEFAULT_MUSIC_ID, MUSIC_TRACKS, downloadMusic, musicDownloaded, removeMusic, type MusicTrack } from './musicLibrary';
import { moveAvailableMusic, musicDropTarget, shuffleSelectedMusic, toggleShuffleExclusion } from './musicQueue';
import { useMusicPlayback } from './useMusicPlayback';

type Options = Omit<Parameters<typeof useMusicPlayback>[0], 'playableMusic' | 'previewMusic'> & {
  previewScope: string;
  musicOrder: string[];
  musicExcluded: string[];
  saveMusicOrder(value: string[]): void;
  saveMusicExcluded(value: string[]): void;
  selectCurrentMusic(id: string): void;
  appLanguage: string;
  t(text: string): string;
};

export function useMusicLibrary({
  previewScope, musicOrder, musicExcluded, saveMusicOrder, saveMusicExcluded, selectCurrentMusic,
  appLanguage, t, ...playback
}: Options) {
  const {currentMusic, setCurrentMusic} = playback;
  const [downloadedMusic,setDownloadedMusic] = useState<Record<string,boolean>>(() => Object.fromEntries(MUSIC_TRACKS.map(track => [track.id,musicDownloaded(track)])));
  const musicTransfers = useRef(new Set<string>());
  const [musicDownloads,setMusicDownloads] = useState<Record<string,number>>({});
  const [musicDragging,setMusicDragging] = useState(false);
  const [previewState,setPreviewState] = useState<{id:string;scope:string} | null>(null);
  const previewMusic=previewState?.scope===previewScope ? previewState.id : null;
  const setPreviewMusic=useCallback((id:string | null) => setPreviewState(id ? {id,scope:previewScope} : null),[previewScope]);
  const musicRowLayouts=useRef<Record<string,{y:number;height:number}>>({});
  const musicQueue = useMemo(() => musicOrder.filter(id => downloadedMusic[id]),[musicOrder,downloadedMusic]);
  const playableMusic = useMemo(() => musicQueue.filter(id => !musicExcluded.includes(id)),[musicQueue,musicExcluded]);
  const {pause:pauseMusic, retryPlayback, setMusicError, hasTrack, musicFailed, waitingForMusic} = useMusicPlayback({
    ...playback, playableMusic, previewMusic,
  });

  const retryMusic = useCallback(() => {
    const trackAvailable = hasTrack(currentMusic);
    if (currentMusic !== DEFAULT_MUSIC_ID && !trackAvailable) {
      setDownloadedMusic(current => ({ ...current, [currentMusic]: false }));
      setCurrentMusic(DEFAULT_MUSIC_ID);
      Alert.alert(appLanguage === 'hi' ? 'गीत उपलब्ध नहीं है' : 'Track unavailable', appLanguage === 'hi' ? 'कृपया इसे फिर से डाउनलोड करें।' : 'Please download it again.');
      return;
    }
    retryPlayback();
  }, [appLanguage, currentMusic, hasTrack, retryPlayback, setCurrentMusic]);

  const installMusic = useCallback(async (track:MusicTrack) => {
    if (musicTransfers.current.has(track.id) || musicDownloaded(track)) return;
    musicTransfers.current.add(track.id);
    setMusicDownloads(current => ({...current,[track.id]:0}));
    try {
      await downloadMusic(track,progress => setMusicDownloads(current => ({...current,[track.id]:progress})));
      setDownloadedMusic(current => ({...current,[track.id]:true}));
    } catch (error) {Alert.alert(appLanguage==='hi'?'संगीत डाउनलोड नहीं हो सका':'Could not download music',error instanceof Error ? error.message : t('Please try again.'));}
    finally {musicTransfers.current.delete(track.id);setMusicDownloads(current => {const next={...current}; delete next[track.id]; return next;});}
  }, [appLanguage, t]);
  const deleteMusic = useCallback((track:MusicTrack) => {
    try {
      if (previewMusic===track.id) setPreviewMusic(null);
      removeMusic(track);
      const nextExcluded=musicExcluded.filter(id => id!==track.id);
      const remaining=musicQueue.filter(id => id!==track.id && !nextExcluded.includes(id));
      if (!remaining.length) {
        const included=nextExcluded.filter(id => id!==DEFAULT_MUSIC_ID); saveMusicExcluded(included);
      } else if (nextExcluded.length!==musicExcluded.length) {saveMusicExcluded(nextExcluded);}
      if (currentMusic===track.id) {const next=remaining[0] ?? DEFAULT_MUSIC_ID; selectCurrentMusic(next);}
      setDownloadedMusic(current => ({...current,[track.id]:false}));
    } catch {Alert.alert(appLanguage==='hi'?'संगीत हटाया नहीं जा सका':'Could not remove music',t('Please try again.'));}
  }, [previewMusic, setPreviewMusic, musicExcluded, musicQueue, saveMusicExcluded, currentMusic, selectCurrentMusic, appLanguage, t]);
  const shuffleMusic = useCallback(() => {
    const order = shuffleSelectedMusic(musicOrder, playableMusic);
    saveMusicOrder(order);
    const first = order.find(id => playableMusic.includes(id));
    if (first) {
      setMusicError(false);
      selectCurrentMusic(first);
    }
  }, [musicOrder, playableMusic, saveMusicOrder, setMusicError, selectCurrentMusic]);
  const selectMusic = useCallback((track:MusicTrack) => {
    const id=track.id;
    if (!musicDownloaded(track)) {setDownloadedMusic(current => ({...current,[id]:false})); Alert.alert(appLanguage==='hi'?'गीत उपलब्ध नहीं है':'Track unavailable',appLanguage==='hi'?'कृपया इसे फिर से डाउनलोड करें।':'Please download it again.'); return;}
    const next=toggleShuffleExclusion(musicExcluded,id,musicQueue);
    if (!next) {Alert.alert(appLanguage==='hi'?'एक गीत चुनें':'Keep one track',appLanguage==='hi'?'कम से कम एक गीत चुनें।':'Choose at least one track.'); return;}
    saveMusicExcluded(next);
    if (next.includes(currentMusic)) {const first=musicQueue.find(item => !next.includes(item)); if (first) {setMusicError(false); selectCurrentMusic(first);}}
  }, [appLanguage, musicExcluded, musicQueue, saveMusicExcluded, currentMusic, setMusicError, selectCurrentMusic]);
  const reorderMusicTo=useCallback((id:string,target:string) => {
    if (id===target) return;
    const next=moveAvailableMusic(musicOrder,musicQueue,id,target); saveMusicOrder(next);
    const title=MUSIC_TRACKS.find(track => track.id===id)?.title ?? id;
    AccessibilityInfo.announceForAccessibility(`${title}: ${appLanguage==='hi'?'क्रम':'position'} ${next.filter(item => musicQueue.includes(item)).indexOf(id)+1} / ${musicQueue.length}`);
  },[musicOrder,musicQueue,appLanguage,saveMusicOrder]);
  const reorderMusic=useCallback((id:string, direction:-1|1) => {
    const index=musicQueue.indexOf(id); const target=musicQueue[index+direction];
    if (target) reorderMusicTo(id,target);
  },[musicQueue,reorderMusicTo]);
  const dropMusic=useCallback((id:string,dy:number) => {
    const target=musicDropTarget(musicQueue,musicRowLayouts.current,id,dy);
    reorderMusicTo(id,target);
  },[musicQueue,reorderMusicTo]);
  return {
    downloadedMusic, musicDownloads, musicDragging, setMusicDragging, previewScope,
    previewMusic, setPreviewMusic, setPreviewState, musicRowLayouts, musicQueue,
    pauseMusic, retryMusic, setMusicError, musicFailed, waitingForMusic,
    installMusic, deleteMusic, shuffleMusic, selectMusic, dropMusic, reorderMusic,
  };
}
