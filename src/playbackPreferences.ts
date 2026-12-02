export function readPlaybackPreferences(values: Readonly<Record<string, string | undefined>>) {
  const seconds = Number(values['auto-scroll-seconds']);
  const volume = Number(values['music-volume']);
  return {
    autoScrollEnabled: values['auto-scroll-enabled'] === 'true',
    autoScrollSeconds: Number.isInteger(seconds) && seconds >= 3 && seconds <= 60 ? Math.min(30, seconds) : 15,
    backgroundReadingAudio: values['background-reading-audio'] === 'true',
    musicDefaultEnabled: values['music-enabled'] !== 'false',
    musicEverywhere: values['music-everywhere'] === 'true',
    musicVolume: Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : 0.2,
  };
}

export type PlaybackPreferences = ReturnType<typeof readPlaybackPreferences>;
