import { type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppLanguage } from './AppLanguage';
import { ReaderWalkthroughSheet } from './ReaderWalkthroughSheet';
import { TranslationReportSheet } from './TranslationReportSheet';
import type { Palette } from './readingAppearance';

type WebMenu = {
  title?: string;
  close(): void;
  actions: {label: string; disabled?: boolean; suffix?: string; run(): void}[];
};

export type ReaderOverlayState = {
  walkthrough: Omit<ComponentProps<typeof ReaderWalkthroughSheet>, 'colors'>;
  shuffleMessage: string;
  report: Omit<ComponentProps<typeof TranslationReportSheet>, 'colors' | 'hindi'> | null;
  webAudioMenu: WebMenu | null;
  webBookMenu: {
    title: string;
    close(): void;
    actions: readonly {id?: string; title: string}[];
    run(id: string): void;
  } | null;
};

function ReaderWebMenu({colors, menu, closeLabel}: {colors: Palette; menu: WebMenu; closeLabel: string}) {
  return <View style={styles.overlay}>
    <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={menu.close} style={StyleSheet.absoluteFill}/>
    <View style={[styles.sheet,{backgroundColor:colors.white}]}>
      {menu.title && <Text accessibilityRole="header" style={[styles.title,{color:colors.ink}]}>{menu.title}</Text>}
      {menu.actions.map(({label, disabled, suffix, run}) => (
        <Pressable key={label} accessibilityRole="button" disabled={disabled} onPress={() => {menu.close(); run();}}
          style={({pressed}) => [styles.action,{borderColor:colors.line},pressed && {opacity:0.65}]}>
          <Text style={[styles.label,{color:colors.ink}]}>{label}</Text>
          {suffix && <Text style={{color:colors.muted,fontSize:28}}>{suffix}</Text>}
        </Pressable>
      ))}
    </View>
  </View>;
}

export function ReaderOverlays({colors, walkthrough, shuffleMessage, report, webAudioMenu, webBookMenu}: ReaderOverlayState & {colors: Palette}) {
  const {appLanguage, t} = useAppLanguage();
  const insets = useSafeAreaInsets();
  return <>
    <ReaderWalkthroughSheet colors={colors} {...walkthrough}/>
    {!!shuffleMessage && <View pointerEvents="none" style={[styles.shuffle,{top:insets.top+70,backgroundColor:colors.white,borderColor:colors.line}]}>
      <Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:14,textAlign:'center'}}>{shuffleMessage}</Text>
    </View>}
    {Platform.OS==='web' && webAudioMenu &&
      <ReaderWebMenu colors={colors} menu={webAudioMenu} closeLabel={appLanguage==='hi'?'बंद करें':'Close controls'}/>}
    {report && <TranslationReportSheet colors={colors} hindi={appLanguage==='hi'} {...report}/>}
    {Platform.OS==='web' && webBookMenu &&
      <ReaderWebMenu colors={colors} closeLabel={t('Close book menu')} menu={{
        title:webBookMenu.title, close:webBookMenu.close,
        actions:webBookMenu.actions.map(({id, title}) => ({
          label:title, suffix:id === 'shuffle' ? '↻' : undefined,
          run:() => {if (id) webBookMenu.run(id);},
        })),
      }}/>}
  </>;
}

const styles = StyleSheet.create({
  overlay:{...StyleSheet.absoluteFill,justifyContent:'flex-end',zIndex:10},
  sheet:{borderTopLeftRadius:24,borderTopRightRadius:24,padding:24},
  title:{fontFamily:'serif',fontSize:22,marginBottom:8},
  label:{flex:1,fontSize:16,fontWeight:'600'},
  action:{minHeight:80,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:18,borderBottomWidth:1},
  shuffle:{position:'absolute',alignSelf:'center',maxWidth:'85%',paddingVertical:10,paddingHorizontal:16,borderRadius:22,
    borderWidth:1,shadowColor:'#000',shadowOpacity:0.14,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:5},
});
