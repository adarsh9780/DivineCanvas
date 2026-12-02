import { createFeatureScope } from './featureScope';
import { useCallback, useState } from 'react';
import { DEFAULT_MUSIC_ID, MUSIC_TRACKS, musicDownloaded } from './musicLibrary';
import { normalizeMusicOrder } from './musicQueue';
import { readPlaybackPreferences } from './playbackPreferences';

type MusicOverride = 'paused' | 'reader' | 'app' | null;

export function usePlaybackPreferences(save: (key: string, value: string) => void) {
  const [preferences, setPreferences] = useState(() => readPlaybackPreferences({}));
  const [musicOverride, setMusicOverride] = useState<MusicOverride>(null);
  const [musicOrder, setMusicOrder] = useState(() => MUSIC_TRACKS.map(track => track.id));
  const [musicExcluded, setMusicExcluded] = useState<string[]>([]);
  const [currentMusic, setCurrentMusic] = useState(DEFAULT_MUSIC_ID);

  const hydrate = useCallback((values: Readonly<Record<string, string | undefined>>) => {
    setPreferences(readPlaybackPreferences(values));
    const defaults = MUSIC_TRACKS.map(track => track.id);
    let order = defaults;
    try { order = normalizeMusicOrder(JSON.parse(values['music-order'] ?? 'null'), defaults); }
    catch { /* Use the default order. */ }
    let excluded: string[] = [];
    try {
      const saved: unknown = JSON.parse(values['music-excluded'] ?? '[]');
      if (Array.isArray(saved)) excluded = saved.filter((id): id is string => typeof id === 'string' && defaults.includes(id));
    } catch { /* Include all tracks. */ }
    const downloaded = new Set(MUSIC_TRACKS.filter(musicDownloaded).map(track => track.id));
    const available = order.filter(id => downloaded.has(id));
    if (!available.some(id => !excluded.includes(id))) excluded = [];
    const allowed = available.filter(id => !excluded.includes(id));
    const savedTrack = values['music-current'];
    setMusicOrder(order);
    setMusicExcluded(excluded);
    if (savedTrack && allowed.includes(savedTrack)) setCurrentMusic(savedTrack);
    else if (allowed.length) setCurrentMusic(allowed[0]);
  }, []);

  const setAutoScrollEnabled = useCallback((value: boolean) => {
    setPreferences(current => ({...current, autoScrollEnabled:value}));
    save('auto-scroll-enabled', String(value));
  }, [save]);

  const saveMusicOrder = useCallback((order: string[]) => {
    setMusicOrder(order);
    save('music-order', JSON.stringify(order));
  }, [save]);

  const saveMusicExcluded = useCallback((excluded: string[]) => {
    setMusicExcluded(excluded);
    save('music-excluded', JSON.stringify(excluded));
  }, [save]);
  const selectCurrentMusic = useCallback((id: string) => {
    setCurrentMusic(id);
    save('music-current', id);
  }, [save]);
  const setAutoScrollSeconds = useCallback((value: number) => {
    setPreferences(current => ({...current, autoScrollSeconds:value}));
    save('auto-scroll-seconds', String(value));
  }, [save]);
  const setBackgroundReadingAudio = useCallback((value: boolean) => {
    setPreferences(current => ({...current, backgroundReadingAudio:value}));
    save('background-reading-audio', String(value));
  }, [save]);
  const setMusicDefaultEnabled = useCallback((value: boolean) => {
    setPreferences(current => ({...current, musicDefaultEnabled:value}));
    setMusicOverride(null);
    save('music-enabled', String(value));
  }, [save]);
  const setMusicEverywhere = useCallback((value: boolean) => {
    setPreferences(current => ({...current, musicEverywhere:value}));
    setMusicOverride(null);
    save('music-everywhere', String(value));
  }, [save]);
  const setMusicVolume = useCallback((value: number, persist = false) => {
    setPreferences(current => current.musicVolume === value ? current : {...current, musicVolume:value});
    if (persist) save('music-volume', String(value));
  }, [save]);

  return {
    ...preferences,
    hydrate,
    musicOrder, musicExcluded, currentMusic, setCurrentMusic, saveMusicOrder,
    saveMusicExcluded,
    selectCurrentMusic,
    musicEnabled: musicOverride === null ? preferences.musicDefaultEnabled : musicOverride !== 'paused',
    playThroughoutApp: musicOverride === 'app' || preferences.musicEverywhere,
    setMusicOverride,
    setAutoScrollEnabled,
    setAutoScrollSeconds,
    setBackgroundReadingAudio,
    setMusicDefaultEnabled,
    setMusicEverywhere,
    setMusicVolume,
  };
}

export const {Provider:PlaybackPreferencesProvider, useStateSlice:usePlaybackPreferencesState} = createFeatureScope<ReturnType<typeof usePlaybackPreferences>>('PlaybackPreferences');
