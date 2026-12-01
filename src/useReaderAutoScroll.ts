import { useEffect } from 'react';

type AutoScrollOptions = {
  enabled: boolean;
  seconds: number;
  position: number;
  interactionCount: number;
  advanceContinuation(): boolean | undefined;
  advancePassage(position: number): void;
};

export function useReaderAutoScroll({enabled, seconds, position, interactionCount, advanceContinuation, advancePassage}: AutoScrollOptions) {
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      if (!advanceContinuation()) advancePassage(position + 1);
    }, seconds * 1000);
    return () => clearTimeout(timer);
  }, [enabled, seconds, position, interactionCount, advanceContinuation, advancePassage]);
}
