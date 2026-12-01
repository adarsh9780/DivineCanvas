import { useMemo, useSyncExternalStore } from 'react';
import type { AudioPlaylist, AudioPlaylistStatus } from 'expo-audio';

type PlaylistStatusSource = Pick<AudioPlaylist, 'id' | 'currentStatus' | 'addListener'>;
type StatusFlag = (status: AudioPlaylistStatus) => boolean;

export const isMusicLoaded: StatusFlag = status => status.isLoaded;
export const isNarrationPreparing: StatusFlag = status => !status.playing || status.isBuffering;

function createFlagStore(player: PlaylistStatusSource, select: StatusFlag) {
  let selected = select(player.currentStatus);
  const getSnapshot = () => selected;
  const subscribe = (notify: () => void) => {
    const update = (status: AudioPlaylistStatus) => {
      if (status.id !== player.id) return;
      const next = select(status);
      if (next === selected) return;
      selected = next;
      notify();
    };
    const subscription = player.addListener('playlistStatusUpdate', update);
    update(player.currentStatus);
    return () => subscription.remove();
  };
  return {subscribe, getSnapshot};
}

/** Listen to a single playback flag. Position-only events do not update React state. */
export function usePlaybackStatus(player: PlaylistStatusSource, select: StatusFlag): boolean {
  const store = useMemo(() => createFlagStore(player, select), [player, select]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
