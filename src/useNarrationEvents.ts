import { useEffect } from 'react';
import type { AudioPlaylist } from 'expo-audio';
import type { PassageAudioQueue } from './readingAudioSession';

type NarrationSession = {queue: PassageAudioQueue; background: boolean};
type NarrationEvents = {
  failed(error: unknown): void;
  remotePlaybackChanged(playing: boolean): void;
};

export function useNarrationEvents(
  player: AudioPlaylist,
  session: {readonly current: NarrationSession | null},
  remoteControlsAvailable: boolean,
  events: NarrationEvents,
) {
  useEffect(() => {
    const positions = player.addListener('trackChanged', () => {
      // Native queue changes can emit intermediate track indices.
      queueMicrotask(() => session.current?.queue.syncPosition());
    });
    const status = player.addListener('playlistStatusUpdate', event => {
      const current = session.current;
      if (!current) return;
      if ('error' in event && event.error) events.failed(event.error);
      else if (event.didJustFinish) current.queue.finishTrack();
    });
    const remote = remoteControlsAvailable ? player.addListener('remotePlaybackUpdate', ({playing}) => {
      const current = session.current;
      if (!current?.background) return;
      current.queue.setRemotePlaying(playing);
      events.remotePlaybackChanged(playing);
    }) : undefined;
    return () => { positions.remove(); status.remove(); remote?.remove(); };
  }, [player, session, remoteControlsAvailable, events]);
}
