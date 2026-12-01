import { useCallback } from 'react';
import { AppState } from 'react-native';
import type { AudioPlaylist } from 'expo-audio';
import { configureReadingAudio, type PassageAudioQueue } from './readingAudioSession';

type Source<T> = {readonly current: T};
type Options = {
  narrationPlayer: AudioPlaylist;
  narrationQueue: Source<{queue: PassageAudioQueue} | null>;
  readAloudRef: Source<boolean>;
  currentIndex: Source<number>;
  narrationMetadata(position: number): Parameters<AudioPlaylist['setActiveForLockScreen']>[1];
  setNarrationOwnsControls(value: boolean): void;
  setRemoteReadingPaused(value: boolean): void;
};

export function useNarrationTransport({
  narrationPlayer, narrationQueue, readAloudRef, currentIndex, narrationMetadata,
  setNarrationOwnsControls, setRemoteReadingPaused,
}: Options) {
  const clearNarrationControls = useCallback(() => {
    narrationPlayer.clearLockScreenControls();
    narrationPlayer.resetRemoteTransport?.();
    setNarrationOwnsControls(false);
    setRemoteReadingPaused(false);
    void configureReadingAudio(false).catch(error => console.warn('Unable to restore foreground audio:', error));
  }, [narrationPlayer, setNarrationOwnsControls, setRemoteReadingPaused]);

  const prepareNarrationPlayback = useCallback(async (queue: PassageAudioQueue, background: boolean) => {
    if (narrationQueue.current?.queue !== queue || !readAloudRef.current) return false;
    await configureReadingAudio(background);
    if (narrationQueue.current?.queue !== queue || !readAloudRef.current) return false;
    const state = AppState.currentState;
    if (!background && state != null && state !== 'active') return false;
    if (background) {
      narrationPlayer.setActiveForLockScreen(true, narrationMetadata(currentIndex.current), {
        showPreviousTrack: true,
        showNextTrack: true,
      });
      setNarrationOwnsControls(true);
    }
    return true;
  }, [narrationPlayer, narrationMetadata, setNarrationOwnsControls, currentIndex, narrationQueue, readAloudRef]);

  return {clearNarrationControls, prepareNarrationPlayback};
}
