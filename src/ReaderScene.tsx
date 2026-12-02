import { createContext, useContext, useEffect, useState, type ComponentRef, type Ref } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, type ImageSourcePropType, type ViewProps } from 'react-native';
import { useIsFocused } from 'expo-router';
import { FilterImage } from 'react-native-svg/filter-image';
import type { Filters } from 'react-native-svg/filter-image';
import { useAppLanguage } from './AppLanguage';
import { BooksSurface } from './BooksSurface';
import { ReaderOverlays, type ReaderOverlayState } from './ReaderOverlays';
import { ReaderViewport } from './ReaderViewport';
import { palettes, type Palette } from './readingAppearance';
import { useTabState } from './TabState';

export type ReaderSceneState = ReaderOverlayState & {
  activate(): void;
  immersive: boolean;
  chapterScrubbing: boolean;
  touchHandlers: ViewProps;
  attachView: Ref<ComponentRef<typeof View>>;
  onHeight(height: number): void;
  background?: ImageSourcePropType;
  imageFilters: Filters;
  imageKey: string;
  countdown: {key: string; seconds: number; active: boolean; finished: boolean} | null;
};

export const ReaderSceneContext = createContext<ReaderSceneState | null>(null);
export function useReaderScene() {
  const state = useContext(ReaderSceneContext);
  if (!state) throw new Error('Missing reader scene provider');
  return state;
}

export function ReaderScene() {
  const {immersive, touchHandlers, attachView, onHeight, background, imageFilters, imageKey, countdown, walkthrough, shuffleMessage, report, webAudioMenu, webBookMenu} = useReaderScene();
  const focused = useIsFocused();
  const colors = palettes[useTabState(state => state.colorTheme)];
  return <BooksSurface focused={focused} immersive={immersive} touchHandlers={touchHandlers}>
    {countdown && <View style={styles.playbackStatus}><AutoScrollCountdown key={countdown.key} seconds={countdown.seconds}
      active={countdown.active} finished={countdown.finished} colors={colors}/></View>}
    <View ref={attachView} collapsable={false} style={styles.main} onLayout={event => onHeight(event.nativeEvent.layout.height)}>
      {background !== undefined && <View pointerEvents="none" style={styles.fixedBackground}>
        <Image source={background} style={styles.backgroundImage} resizeMode="cover"/>
        {imageFilters.length > 0 && <FilterImage key={imageKey} source={background} style={styles.filteredBackgroundImage} resizeMode="cover" filters={imageFilters}/>}
        <View style={styles.backgroundScrim}/>
      </View>}
      <ReaderViewport/>
    </View>
    <ReaderOverlays colors={colors} walkthrough={walkthrough} shuffleMessage={shuffleMessage} report={report}
      webAudioMenu={webAudioMenu} webBookMenu={webBookMenu}/>
  </BooksSurface>;
}

function AutoScrollCountdown({seconds, active, finished, colors}: {seconds: number; active: boolean; finished: boolean; colors: Palette}) {
  const {t} = useAppLanguage();
  const [remaining, setRemaining] = useState(seconds);
  const [progress] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!active) return;
    const startedAt = Date.now();
    const animation = Animated.timing(progress, {toValue:0, duration:seconds * 1000, easing:Easing.linear, useNativeDriver:true});
    animation.start();
    const clock = setInterval(() => setRemaining(Math.max(0, Math.ceil(seconds - (Date.now() - startedAt) / 1000))), 200);
    return () => { clearInterval(clock); animation.stop(); progress.setValue(1); };
  }, [active, progress, seconds]);

  return <View accessibilityRole="timer" accessibilityLabel={finished ? t("Auto-scroll finished") : active ? (t('Next passage in') + ` ${remaining} ` + t('seconds')) : t("Auto-scroll paused")} style={{minWidth:68,alignItems:'center',gap:5}}>
    <Text style={{fontSize:13,fontWeight:'600',color:colors.muted,fontVariant:['tabular-nums']}}>{finished ? t("Finished") : active ? `${remaining}${t('s')}` : t("Paused")}</Text>
    <View style={{height:2,width:48,borderRadius:1,backgroundColor:colors.line,overflow:'hidden'}}><Animated.View style={{height:2,width:48,backgroundColor:colors.accent,transform:[{scaleX:active ? progress : 1}]}}/></View>
  </View>;
}


const styles = StyleSheet.create({
  main:{flex:1},
  playbackStatus:{minHeight:30,alignItems:'center',justifyContent:'center',paddingBottom:6},
  fixedBackground:{position:'absolute',top:0,right:0,bottom:0,left:0,overflow:'hidden',backgroundColor:'#181818'},
  backgroundImage:{width:'100%',height:'100%'},
  filteredBackgroundImage:{position:'absolute',width:'100%',height:'100%',resizeMode:'cover'},
  backgroundScrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(0,0,0,0.64)'},
});
