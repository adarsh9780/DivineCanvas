import { useCallback, useEffect, useRef } from 'react';
import type { AudioPlaylist } from 'expo-audio';
import { guardNarrationCallbacks } from './narrationCallbacks';
import { PassageAudioQueue } from './readingAudioSession';
import type { GeneratedSpeech, SpeechLanguage } from './speech/engine';

export type NarrationSession = {
  queue: PassageAudioQueue;
  revision: number;
  bookId: string;
  background: boolean;
  language: SpeechLanguage;
  selectionKey: string;
};

export function useNarrationOwner() {
  const session = useRef<NarrationSession | null>(null);
  const attach = useCallback((next: NarrationSession) => { session.current = next; }, []);
  const detach = useCallback(() => {
    const previous = session.current;
    session.current = null;
    return previous;
  }, []);
  return {session, attach, detach};
}

type Options = {
  session: {readonly current: NarrationSession | null};
  attach(session: NarrationSession): void;
  navigationRevision: {readonly current:number};
  allowed: boolean;
  enabled: boolean;
  requested: {readonly current: boolean};
  bookId: string;
  language: SpeechLanguage;
  position: number;
  count: number;
  background: boolean;
  selectionKey: string;
  player: AudioPlaylist;
  generate(position: number, signal: AbortSignal): Promise<GeneratedSpeech>;
  prepare(queue: PassageAudioQueue, background: boolean): Promise<boolean>;
  started(): void;
  stop(): void;
  progress(position: number): void;
  finish(): void;
  failed(error: unknown): void;
};

export function useNarrationQueue({
  session, attach, navigationRevision, allowed, enabled, requested, bookId, language, position, count, background,
  selectionKey, player, generate, prepare, started, stop, progress, finish, failed,
}: Options) {
  useEffect(() => {
    const previous = session.current;
    if (!previous || (allowed && previous.bookId === bookId && previous.language === language &&
        previous.selectionKey === selectionKey && previous.background === background &&
        previous.revision === navigationRevision.current && previous.queue.position === position)) return;
    const timer = setTimeout(() => { if (session.current === previous) stop(); }, 0);
    return () => clearTimeout(timer);
  }, [session, navigationRevision, allowed, bookId, language, selectionKey, background, position, stop]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      if (session.current || !requested.current) return;
      const revision = navigationRevision.current;
      const isCurrent = () => session.current?.queue === queue && navigationRevision.current === revision;
      const queue: PassageAudioQueue = new PassageAudioQueue({
        player, start:position, count, generate,
        beforePlay: () => isCurrent() ? prepare(queue, background) : Promise.resolve(false),
        ...guardNarrationCallbacks(isCurrent, {progress, finish, failed}),
      });
      attach({queue, revision, bookId, background, language, selectionKey});
      started();
      void queue.start();
    }, 0);
    return () => clearTimeout(timer);
  }, [session, attach, navigationRevision, enabled, requested, bookId, language, position, count, background, selectionKey,
    player, generate, prepare, started, progress, finish, failed]);
}
