import { useEffect } from 'react';
import type { AudioPlaylist } from 'expo-audio';
import { PassageAudioQueue } from './readingAudioSession';
import type { GeneratedSpeech, SpeechLanguage } from './speech/engine';

export type NarrationSession = {
  queue: PassageAudioQueue;
  bookId: string;
  background: boolean;
  language: SpeechLanguage;
  selectionKey: string;
};

type Options = {
  session: {readonly current: NarrationSession | null};
  attach(session: NarrationSession): void;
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
  session, attach, allowed, enabled, requested, bookId, language, position, count, background,
  selectionKey, player, generate, prepare, started, stop, progress, finish, failed,
}: Options) {
  useEffect(() => {
    const previous = session.current;
    if (!previous || (allowed && previous.bookId === bookId && previous.language === language &&
        previous.selectionKey === selectionKey && previous.background === background &&
        previous.queue.position === position)) return;
    const timer = setTimeout(() => { if (session.current === previous) stop(); }, 0);
    return () => clearTimeout(timer);
  }, [session, allowed, bookId, language, selectionKey, background, position, stop]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      if (session.current || !requested.current) return;
      const queue: PassageAudioQueue = new PassageAudioQueue({
        player, start:position, count, generate,
        beforePlay: () => prepare(queue, background),
        onPosition:progress, onFinish:finish, onError:failed,
      });
      attach({queue, bookId, background, language, selectionKey});
      started();
      void queue.start();
    }, 0);
    return () => clearTimeout(timer);
  }, [session, attach, enabled, requested, bookId, language, position, count, background, selectionKey,
    player, generate, prepare, started, progress, finish, failed]);
}
