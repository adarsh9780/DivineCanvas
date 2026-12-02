import { useCallback, useEffect, useRef } from 'react';
import type { ScrollToPassage } from './ReaderViewport';
import type { ReadingSession } from './readingSession';

export function useReaderPositionNavigation({
  position, active, session, scroll, rememberPosition, invalidateNarration, back, returnToReader,
}: {
  position:number;
  active:boolean;
  session:ReadingSession;
  scroll:{readonly current:ScrollToPassage | null};
  rememberPosition(position:number):void;
  invalidateNarration():void;
  back():void;
  returnToReader():void;
}) {
  const pendingJump = useRef<number|null>(null);

  const selectChapter = useCallback((target:number) => {
    if (target < 0) return;
    pendingJump.current = target;
    rememberPosition(target);
    back();
  }, [rememberPosition, back]);

  const jump = useCallback((target:number) => {
    if (target < 0) return;
    pendingJump.current = target;
    rememberPosition(target);
    returnToReader();
    back();
  }, [rememberPosition, returnToReader, back]);

  useEffect(() => {
    if (!active || pendingJump.current === null) return;
    const target = pendingJump.current;
    const frame = requestAnimationFrame(() => {
      if (!scroll.current) return;
      scroll.current(target,false);
      pendingJump.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, position, scroll]);

  function previewChapterPosition(target:number) {
    if (target !== position) invalidateNarration();
    scroll.current?.(target,false);
    session.previewPosition(target);
  }

  function selectChapterPosition(target:number) {
    rememberPosition(target);
    requestAnimationFrame(() => scroll.current?.(target,false));
  }

  return {selectChapter,jump,previewChapterPosition,selectChapterPosition};
}
