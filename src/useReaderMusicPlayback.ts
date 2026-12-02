import { useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { shallowEqual } from './featureScope';
import { DEFAULT_MUSIC_ID } from './musicLibrary';
import { useMusicLibraryState } from './useMusicLibrary';
import { useMusicPlayback } from './useMusicPlayback';

type Options = Omit<Parameters<typeof useMusicPlayback>[0], 'previewMusic' | 'playableMusic'> & {appLanguage:string};

export function useReaderMusicPlayback({appLanguage, ...options}:Options) {
  const {currentMusic, setCurrentMusic} = options;
  const {previewMusic, setPreviewMusic, playableMusic, retryRevision, markUnavailable} = useMusicLibraryState(
    ({previewMusic,setPreviewMusic,playableMusic,retryRevision,markUnavailable}) =>
      ({previewMusic,setPreviewMusic,playableMusic,retryRevision,markUnavailable}), shallowEqual,
  );
  const {pause:pauseMusic, retryPlayback, setMusicError, hasTrack, musicFailed, waitingForMusic}
    = useMusicPlayback({...options, previewMusic, playableMusic});

  useEffect(() => {setMusicError(false);}, [retryRevision, setMusicError]);

  const retryMusic = useCallback(() => {
    if (currentMusic !== DEFAULT_MUSIC_ID && !hasTrack(currentMusic)) {
      markUnavailable(currentMusic);
      setCurrentMusic(DEFAULT_MUSIC_ID);
      Alert.alert(appLanguage === 'hi' ? 'गीत उपलब्ध नहीं है' : 'Track unavailable',
        appLanguage === 'hi' ? 'कृपया इसे फिर से डाउनलोड करें।' : 'Please download it again.');
      return;
    }
    retryPlayback();
  }, [appLanguage,currentMusic,hasTrack,markUnavailable,retryPlayback,setCurrentMusic]);

  return {previewMusic,setPreviewMusic,pauseMusic,retryMusic,setMusicError,musicFailed,waitingForMusic};
}
