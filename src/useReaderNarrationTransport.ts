import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useAudioPlaylist } from 'expo-audio';
import { GITA_BOOK_ID, type Book } from './book';
import { useNarrationTransport } from './useNarrationTransport';
import { useNarrationEvents } from './useNarrationEvents';
import { useNarrationOwner } from './useNarrationQueue';
import { isNarrationPreparing, usePlaybackStatus } from './usePlaybackStatus';

export function useReaderNarrationTransport({activeBook, getPosition, backgroundReadingAudio, t}: {
  activeBook:Book; getPosition():number; backgroundReadingAudio:boolean; t(text:string):string;
}) {
  const {id:activeBookId, passages} = activeBook;
  const [readAloud, setReadAloud] = useState(false);
  const readAloudRef = useRef(false);
  const [narrationOwnsControls, setNarrationOwnsControls] = useState(false);
  const [remoteReadingPaused, setRemoteReadingPaused] = useState(false);

  const narrationNavigationRevision = useRef(0);
  const {session:narrationQueue,attach:attachNarration,detach:detachNarration} = useNarrationOwner();
  const [narrating, setNarrating] = useState(false);
  const [narrationError,setNarrationError] = useState(false);
  const narrationPlayer = useAudioPlaylist({ updateInterval: 250 });
  const narrationPreparing = usePlaybackStatus(narrationPlayer, isNarrationPreparing);
  const backgroundPlaybackAvailable = Platform.OS !== 'web' &&
    typeof narrationPlayer.setRemotePlaybackCompanion === 'function' &&
    typeof narrationPlayer.resetRemoteTransport === 'function';
  const nativeBackgroundAudio = backgroundPlaybackAvailable && backgroundReadingAudio;
  const narrationMetadata = useCallback((position: number) => {
    const passage = passages.at(position);
    if (!passage) return {title:t(activeBook.title), artist:'DivineCanvas'};
    const reference = activeBookId === GITA_BOOK_ID
      ? `${passage.chapter}.${passage.label.replace(/^TEXTS?\s+/i, '')}`
      : `${passage.chapterTitle} · ${passage.label}`;
    return { title: `${t(activeBook.title)} · ${reference}`, artist: 'DivineCanvas' };
  }, [passages, activeBookId, activeBook.title, t]);

  const {clearNarrationControls, prepareNarrationPlayback} = useNarrationTransport({
    narrationPlayer, narrationQueue, readAloudRef, getPosition, narrationMetadata,
    setNarrationOwnsControls, setRemoteReadingPaused,
  });

  const stopNarration = useCallback(() => {
    const session = detachNarration();
    if (session?.background) clearNarrationControls();
    session?.queue.dispose();
    setNarrating(false);
  }, [clearNarrationControls, detachNarration, setNarrating]);

  const stopReadAloud = useCallback(() => {
    readAloudRef.current = false;
    setReadAloud(false);
    stopNarration();
  }, [stopNarration, setReadAloud]);

  const narrationEvents = useMemo(() => ({
    failed(error: unknown) {
      console.warn('Could not play narration:', error);
      setNarrationError(true);
      stopReadAloud();
    },
    remotePlaybackChanged(playing: boolean) {
      readAloudRef.current = playing;
      setReadAloud(playing);
      setNarrating(playing);
      setRemoteReadingPaused(!playing);
    },
  }), [stopReadAloud, setNarrationError, setReadAloud, setNarrating, setRemoteReadingPaused]);
  useNarrationEvents(narrationPlayer, narrationQueue, backgroundPlaybackAvailable, narrationEvents);

  const invalidateNarration = useCallback(() => {narrationNavigationRevision.current++;}, []);
  const armReadAloud = useCallback(() => {
    readAloudRef.current = true;
    setReadAloud(true);
  }, []);

  function resumeReadAloud(index:number) {
    armReadAloud();
    const session = narrationQueue.current;
    if (session?.queue.position === index) {
      narrationPlayer.resetRemoteTransport?.();
      setRemoteReadingPaused(false);
      const revision = narrationNavigationRevision.current;
      void prepareNarrationPlayback(session.queue, session.background).then(canPlay => {
        if (!canPlay || !readAloudRef.current || narrationQueue.current !== session || narrationNavigationRevision.current !== revision) return;
        session.queue.resume();
        setNarrating(true);
      }).catch(error => {
        if (narrationQueue.current !== session || narrationNavigationRevision.current !== revision) return;
        stopReadAloud();
        setNarrationError(true);
        console.warn('Could not resume read-aloud:', error);
      });
    }
  }

  function pauseReadAloud() {
    readAloudRef.current = false;
    const session = narrationQueue.current;
    if (session?.queue.hasStarted) {
      session.queue.pause();
      if (session.background) clearNarrationControls();
      setNarrating(false);
    } else {
      stopNarration();
    }
    setReadAloud(false);
  }

  useEffect(() => () => {
    detachNarration()?.queue.dispose();
  }, [detachNarration]);

  return {
    readAloud,armReadAloud,invalidateNarration,readAloudRef,narrationOwnsControls,remoteReadingPaused,narrationNavigationRevision,
    narrationQueue,attachNarration,narrating,setNarrating,narrationError,setNarrationError,narrationPlayer,narrationPreparing,
    backgroundPlaybackAvailable,nativeBackgroundAudio,narrationMetadata,prepareNarrationPlayback,stopNarration,
    stopReadAloud,resumeReadAloud,pauseReadAloud,
  };
}
