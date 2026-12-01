import { createContext, memo, useContext } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type MusicControlState = {
  label: string;
  disabled: boolean;
  loading: boolean;
  failed: boolean;
  playing: boolean;
  toggle(): void;
};

export const MusicControlContext = createContext<MusicControlState | null>(null);

export const MusicControl = memo(function MusicControl({color}: {color: string}) {
  const state = useContext(MusicControlContext);
  if (!state) return null;
  const {label, disabled, loading, failed, playing, toggle} = state;
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{disabled,busy:loading}} disabled={disabled} onPress={toggle} style={styles.button}>
    {loading ? <ActivityIndicator color={color} size="small"/> : failed
      ? <Text style={[styles.error, {color}]}>!</Text>
      : <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M11 5 6 9H3v6h3l5 4V5Z"/>
        {playing ? <Path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/> : <Path d="m16 9 5 6m0-6-5 6"/>}
      </Svg>}
  </Pressable>;
});

const styles = StyleSheet.create({
  button:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  error:{fontSize:22,fontWeight:'600'},
});
