import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, type GestureResponderEvent } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import type { Passage } from './book';
import { isDoubleTap, selectedLookupWord, selectionRange, type Tap, type TextSegment } from './lookupGesture';

type Language = 'en' | 'hi' | 'sa';

type ReaderInteractions = {
  enabled:boolean;
  languageTapEnabled:boolean;
  bookId:string;
  position:number;
  language:Language;
  t(text:string):string;
  showWord(word:string, language:Language):unknown;
  changeImmersive(value:boolean):void;
  switchReadingLanguage():void;
  onInteractionStart():void;
  onInteractionEnd():void;
};

export function useReaderInteractions({
  enabled, languageTapEnabled, bookId, position, language, t, showWord, changeImmersive,
  switchReadingLanguage, onInteractionStart, onInteractionEnd,
}:ReaderInteractions) {
  const [pinching, setPinching] = useState(false);
  const pinch = useRef<{distance:number; triggered:boolean}|null>(null);
  function pinchDistance(event:GestureResponderEvent) {const touches=event.nativeEvent.touches; return touches.length===2 ? Math.hypot(touches[0].pageX-touches[1].pageX,touches[0].pageY-touches[1].pageY) : null;}
  function startPinch(event:GestureResponderEvent) {
    if (!enabled) return;
    const distance=pinchDistance(event); if (distance===null || distance<20) return;
    pinch.current={distance,triggered:false}; setPinching(true); touchStart.current=null;
  }
  function movePinch(event:GestureResponderEvent) {
    const gesture=pinch.current, distance=pinchDistance(event);
    if (!gesture || gesture.triggered || distance===null) return;
    if (distance-gesture.distance > Math.max(35,gesture.distance*0.25)) {gesture.triggered=true; changeImmersive(true);}
    else if (gesture.distance-distance > Math.max(35,gesture.distance*0.25)) {gesture.triggered=true; changeImmersive(false);}
  }
  function finishPinch(event:GestureResponderEvent) {if (event.nativeEvent.touches.length<2) {pinch.current=null; setPinching(false);}}
  const activeSelection = useRef<{passageId:string; language:'en'|'hi'|'sa'; start:number; end:number; anchorStart:number; anchorEnd:number} | null>(null);
  const previousWordTap = useRef<Tap | null>(null);
  const passageTapStart = useRef<{x:number;y:number;time:number;passageId:string}|null>(null);
  const ignorePassageTap = useRef(false);
  const pendingLanguageTap = useRef<{tap:Tap; timer:ReturnType<typeof setTimeout>}|null>(null);
  useEffect(() => () => {
    if (pendingLanguageTap.current) clearTimeout(pendingLanguageTap.current.timer);
    pendingLanguageTap.current=null;
    passageTapStart.current=null;
    ignorePassageTap.current=false;
  }, [enabled, position, language, bookId]);
  const protectSelectionUntil = useRef(0);
  const touchStart = useRef<{x:number; y:number; time:number; selection:NonNullable<typeof activeSelection.current>} | null>(null);
  const [selectedWord, setSelectedWord] = useState<typeof activeSelection.current>(null);
  const cancelPendingLanguageTap = useCallback(() => {
    if (pendingLanguageTap.current) clearTimeout(pendingLanguageTap.current.timer);
    pendingLanguageTap.current=null;
  }, []);
  function selectPassageWord(passage: Passage, segment: TextSegment, x: number, y: number, time: number) {
    protectSelectionUntil.current = time + 500;
    const nextTap = {time, x, y, passageId:`${passage.id}:${segment.start}`};
    const doubled = isDoubleTap(previousWordTap.current, nextTap);
    previousWordTap.current = doubled ? null : nextTap;
    const previous = activeSelection.current;
    if (doubled) {
      const next = {passageId:passage.id, language, start:segment.start, end:segment.end, anchorStart:segment.start, anchorEnd:segment.end};
      activeSelection.current = next;
      setSelectedWord(next);
      void Haptics.selectionAsync().catch(() => {});
      const word = selectedLookupWord(passage[language], segment.start, segment.end);
      if (word) void showWord(word, language);
    } else if (previous?.passageId === passage.id && previous.language === language) {
      const next = {...previous, ...selectionRange(previous.anchorStart, previous.anchorEnd, segment.start, segment.end)};
      activeSelection.current = next;
      setSelectedWord(next);
    }
  }
  async function copySelection(passage: Passage, time: number) {
    const selection = activeSelection.current;
    if (!selection || selection.passageId !== passage.id) return;
    protectSelectionUntil.current = time + 500;
    try {
      const copied = await Clipboard.setStringAsync(passage[selection.language].slice(selection.start, selection.end));
      if (copied === false) throw new Error('Clipboard unavailable');
      activeSelection.current = null;
      setSelectedWord(null);
    } catch { Alert.alert(t("Could not copy text"), t("Please try again.")); }
  }
  function handlePassageTap(event:GestureResponderEvent, passageId:string, timestamp:number) {
    const start=passageTapStart.current;
    passageTapStart.current=null;
    if (!start || start.passageId!==passageId || timestamp-start.time>350 || Math.hypot(event.nativeEvent.pageX-start.x,event.nativeEvent.pageY-start.y)>12 || activeSelection.current || pinch.current) return;
    const tap={time:timestamp,x:event.nativeEvent.pageX,y:event.nativeEvent.pageY,passageId};
    const pending=pendingLanguageTap.current;
    if (pending) {
      clearTimeout(pending.timer);
      pendingLanguageTap.current=null;
      if (isDoubleTap(pending.tap,tap)) return;
    }
    const timer=setTimeout(() => {
      pendingLanguageTap.current=null;
      if (!activeSelection.current) switchReadingLanguage();
    }, 370);
    pendingLanguageTap.current={tap,timer};
  }
  const clearSelection = useCallback(() => {
    activeSelection.current=null;
    setSelectedWord(null);
  }, []);
  const resetWordTap = useCallback(() => {previousWordTap.current=null;}, []);

  function suppressPassageTap() {
    ignorePassageTap.current=true;
    cancelPendingLanguageTap();
  }

  function passageTouches(passageId:string, isCurrent:boolean) {
    return {
      onTouchStart(event:GestureResponderEvent) {
        const {pageX, pageY, touches} = event.nativeEvent;
        const canTap = enabled && languageTapEnabled && isCurrent && !ignorePassageTap.current &&
          touches.length===1 && !activeSelection.current;
        passageTapStart.current = canTap ? {x:pageX,y:pageY,time:Date.now(),passageId} : null;
      },
      onTouchEnd(event:GestureResponderEvent) {
        handlePassageTap(event,passageId,Date.now());
        ignorePassageTap.current=false;
      },
      onTouchCancel() {
        passageTapStart.current=null;
        ignorePassageTap.current=false;
      },
    };
  }

  const surfaceTouches = {
    onTouchStartCapture:startPinch,
    onTouchMoveCapture:movePinch,
    onTouchEndCapture:finishPinch,
    onTouchCancelCapture:finishPinch,
    onTouchCancel:() => {touchStart.current=null; onInteractionEnd();},
    onTouchStart:(event:GestureResponderEvent) => {
      onInteractionStart();
      const selection = activeSelection.current;
      touchStart.current = event.nativeEvent.touches.length===1 && selection && enabled ? {x:event.nativeEvent.pageX,y:event.nativeEvent.pageY,time:Date.now(),selection} : null;
    },
    onTouchEnd:(event:GestureResponderEvent) => {
      onInteractionEnd();
      const start = touchStart.current;
      touchStart.current = null;
      if (!start || Date.now() - start.time > 350 || Math.hypot(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y) > 12) return;
      // Let word and toolbar presses protect their selection before clearing an outside tap.
      setTimeout(() => {
        if (Date.now() < protectSelectionUntil.current || activeSelection.current !== start.selection) return;
        activeSelection.current = null;
        setSelectedWord(null);
      }, 0);
    },
  };

  return {
    pinching, selectedWord, clearSelection, resetWordTap,
    protectSelection:() => {protectSelectionUntil.current=Date.now()+500;},
    selectPassageWord, copySelection, cancelPendingLanguageTap, suppressPassageTap,
    passageTouches, surfaceTouches,
  };
}
