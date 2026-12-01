import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useAudioPlaylist, type AudioPlaylist, type AudioSource } from 'expo-audio';
import { DEFAULT_MUSIC_ID, MUSIC_TRACKS, musicUri } from './musicLibrary';
import { configureReadingAudio, setReadingMusicVolume, shouldPlayReadingMusic } from './readingAudioSession';
import { isMusicLoaded, usePlaybackStatus } from './usePlaybackStatus';

type MusicPlaybackOptions = {
  playableMusic: string[];
  narrationPlayer: AudioPlaylist;
  nativeBackgroundAudio: boolean;
  narrationOwnsControls: boolean;
  readAloud: boolean;
  readAloudRef: {readonly current: boolean};
  remoteReadingPaused: boolean;
  readingOpen: boolean;
  appActive: boolean;
  ready: boolean;
  musicEnabled: boolean;
  playThroughoutApp: boolean;
  previewMusic: string | null;
  musicVolume: number;
  narrating: boolean;
  currentMusic: string;
  setCurrentMusic(id: string): void;
};

export function useMusicPlayback({
  playableMusic, narrationPlayer, nativeBackgroundAudio, narrationOwnsControls, readAloud,
  readAloudRef, remoteReadingPaused, readingOpen, appActive, ready, musicEnabled,
  playThroughoutApp, previewMusic, musicVolume, narrating, currentMusic, setCurrentMusic,
}: MusicPlaybackOptions) {
  const musicEntries = useMemo(() => playableMusic.flatMap(id => {
    const track = MUSIC_TRACKS.find(item => item.id === id);
    if (!track) return [];
    if (id === DEFAULT_MUSIC_ID) {
      return [{ track, source: { assetId: require('../assets/audio/krishna-flute.mp3'), name: track.title } as AudioSource }];
    }
    const uri = musicUri(track);
    return uri ? [{ track, source: { uri, name: track.title } as AudioSource }] : [];
  }), [playableMusic]);
  const musicPlayer = useAudioPlaylist({ sources: musicEntries.map(entry => entry.source), loop: 'all' });
  const musicLoaded = usePlaybackStatus(musicPlayer, isMusicLoaded);
  const [musicError, setMusicError] = useState(false);
  const [musicAttempt, setMusicAttempt] = useState(0);
  const musicCanFollowNarration = nativeBackgroundAudio && narrationOwnsControls;
  const musicAllowed = !previewMusic && shouldPlayReadingMusic(readingOpen, appActive, musicCanFollowNarration && readAloud, remoteReadingPaused, playThroughoutApp);
  const waitingForMusic = ready && musicEnabled && appActive && musicAllowed && !!musicEntries.length && !musicLoaded && !musicError;
  const musicFailed = musicError;

  useEffect(() => {
    if (!waitingForMusic) return;
    const timer = setTimeout(() => setMusicError(true), 60_000);
    return () => clearTimeout(timer);
  }, [waitingForMusic, musicAttempt, musicPlayer]);

  useEffect(() => {
    if (!nativeBackgroundAudio) return;
    narrationPlayer.setRemotePlaybackCompanion(musicEnabled && readingOpen && musicEntries.length && !musicError ? musicPlayer : null);
    return () => narrationPlayer.setRemotePlaybackCompanion(null);
  }, [narrationPlayer, musicPlayer, musicEnabled, nativeBackgroundAudio, readingOpen, musicEntries.length, musicError]);

  useEffect(() => {
    setReadingMusicVolume(musicPlayer, narrating ? musicVolume * 0.5 : musicVolume);
  }, [musicPlayer, musicVolume, narrating]);

  useEffect(() => {
    const index = musicEntries.findIndex(entry => entry.track.id === currentMusic);
    if (index > -1 && index !== musicPlayer.currentIndex) musicPlayer.skipTo(index);
  }, [musicEntries, musicPlayer, currentMusic]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const status = musicPlayer.addListener('playlistStatusUpdate', event => {
      if ('error' in event && event.error) setMusicError(true);
    });
    const tracks = musicPlayer.addListener('trackChanged', () => {
      const entry = musicEntries[musicPlayer.currentIndex];
      if (entry) setCurrentMusic(entry.track.id);
    });
    return () => { status.remove(); tracks.remove(); };
  }, [musicPlayer, musicEntries, setCurrentMusic]);

  useEffect(() => {
    if (!ready || !musicEnabled || !musicAllowed || !musicEntries.length || musicFailed) {
      musicPlayer.pause();
      return;
    }
    let cancelled = false;
    // Let narration finish configuring the shared session when it is starting or owns the lock screen.
    const narrationManagesAudio = musicCanFollowNarration || (nativeBackgroundAudio && readAloudRef.current);
    const audioReady = narrationManagesAudio ? Promise.resolve() : configureReadingAudio(false);
    void audioReady.then(() => {
      if (cancelled) return;
      const state = AppState.currentState;
      if (!shouldPlayReadingMusic(
        readingOpen, state == null || state === 'active', musicCanFollowNarration && readAloudRef.current,
        narrationPlayer.remoteTransportPaused === true, playThroughoutApp,
      )) return;
      if (!musicPlayer.playing) musicPlayer.play();
    }).catch(error => {
      if (!cancelled) {
        console.warn('Unable to start reading music:', error);
        setMusicError(true);
      }
    });
    return () => { cancelled = true; };
  }, [musicPlayer, narrationPlayer, ready, musicEnabled, musicAllowed, readingOpen, musicCanFollowNarration, nativeBackgroundAudio, musicEntries.length, musicFailed, musicAttempt, playThroughoutApp, readAloudRef]);

  function retryPlayback() {
    setMusicError(false);
    musicPlayer.skipTo(Math.max(0, musicPlayer.currentIndex));
    setMusicAttempt(attempt => attempt + 1);
  }
  return {
    pause: () => musicPlayer.pause(), retryPlayback, setMusicError,
    hasTrack: (id: string) => musicEntries.some(entry => entry.track.id === id),
    musicFailed, waitingForMusic,
  };
}
