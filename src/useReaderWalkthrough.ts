import { createFeatureScope } from './featureScope';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { saveAppSetting } from './appDatabase';
import { PRASHNAVALI_WALKTHROUGH_KEY, READER_WALKTHROUGH_KEY, readerWalkthroughSeen } from './readerWalkthrough';

export function useReaderWalkthrough({ready, readingOpen, textReady, appLanguage}: {
  ready:boolean; readingOpen:boolean; textReady:boolean; appLanguage:string;
}) {
  const [walkthroughSeen,setWalkthroughSeen] = useState(false);
  const [walkthroughVisible,setWalkthroughVisible] = useState(false);
  const [walkthroughSheetOpen,setWalkthroughSheetOpen] = useState(false);
  const [walkthroughStep,setWalkthroughStep] = useState(0);
  const [walkthroughSaving,setWalkthroughSaving] = useState(false);
  useEffect(() => {
    if (!walkthroughVisible || walkthroughSeen || !readingOpen || !textReady) return;
    // Let the reader and its navigation transition become visible before the guide appears.
    const timer=setTimeout(() => setWalkthroughSheetOpen(true), 700);
    return () => clearTimeout(timer);
  },[walkthroughVisible,walkthroughSeen,readingOpen,textReady]);
  async function finishWalkthrough() {
    if (walkthroughSeen || walkthroughSaving || !ready) return;
    setWalkthroughSaving(true);
    try {
      await saveAppSetting(READER_WALKTHROUGH_KEY,'true');
      setWalkthroughSeen(true); setWalkthroughVisible(false); setWalkthroughSheetOpen(false);
    } catch {Alert.alert(appLanguage==='hi'?'सहेजा नहीं जा सका':'Could not save',appLanguage==='hi'?'कृपया फिर प्रयास करें।':'Please try again.');}
    finally {setWalkthroughSaving(false);}
  }
  const resetWalkthrough = useCallback(async (kind:'reader'|'prashnavali') => {
    if (walkthroughSaving || !ready) return;
    setWalkthroughSaving(true);
    try {
      await saveAppSetting(kind==='reader' ? READER_WALKTHROUGH_KEY : PRASHNAVALI_WALKTHROUGH_KEY,'false');
      if (kind==='reader') setWalkthroughSeen(false);
      Alert.alert(appLanguage==='hi'?'परिचय रीसेट हो गया':'Walkthrough reset',kind==='reader' ? (appLanguage==='hi'?'अगली बार पुस्तक खोलने पर परिचय दिखाई देगा।':'The walkthrough will appear the next time you open a book.') : (appLanguage==='hi'?'अगली बार प्रश्नावली खोलने पर परिचय दिखाई देगा।':'The walkthrough will appear the next time you open Prashnavali.'));
    } catch {Alert.alert(appLanguage==='hi'?'रीसेट नहीं हो सका':'Could not reset',appLanguage==='hi'?'कृपया फिर प्रयास करें।':'Please try again.');}
    finally {setWalkthroughSaving(false);}
  }, [appLanguage, ready, walkthroughSaving]);

  const hydrateWalkthrough = useCallback((value?:string) => setWalkthroughSeen(readerWalkthroughSeen(value)), []);
  function offerWalkthrough() {
    if (walkthroughSeen) return;
    setWalkthroughStep(0);
    setWalkthroughSheetOpen(false);
    setWalkthroughVisible(true);
  }

  return {walkthroughVisible,walkthroughSheetOpen,walkthroughStep,walkthroughSaving,setWalkthroughStep,
    finishWalkthrough,resetWalkthrough,hydrateWalkthrough,offerWalkthrough};
}

export const {Provider:ReaderWalkthroughProvider, useStateSlice:useReaderWalkthroughState} = createFeatureScope<ReturnType<typeof useReaderWalkthrough>>('ReaderWalkthrough');
