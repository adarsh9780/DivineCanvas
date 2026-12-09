import { createContext, useContext, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MenuView } from '@expo/ui/community/menu';
import { SymbolView } from 'expo-symbols';
import Svg, { Path } from 'react-native-svg';
import { useAppLanguage } from './AppLanguage';
import { MusicControl } from './MusicControl';
import type { ReadingLanguage } from './book';
import type { Palette } from './readingAppearance';

export type ReaderHeaderState = {
  compact: boolean;
  title: string;
  language: ReadingLanguage;
  prayer?: boolean;
  menuOpen: boolean;
  bookActions: ComponentProps<typeof MenuView>['actions'];
  audioActions: ComponentProps<typeof MenuView>['actions'];
  narrationLabel: string;
  narrationError: boolean;
  narrationLoading: boolean;
  narrationUnavailable: boolean;
  readAloud: boolean;
  showChapters(): void;
  switchLanguage(): void;
  measureLanguage(width: number): void;
  enterMenu(): void;
  exitMenu(): void;
  showWebAudioMenu(): void;
  onBookAction(id: string): void;
  onAudioAction(id: string): void;
  toggleNarration(): void;
};

export const ReaderHeaderContext = createContext<ReaderHeaderState | null>(null);

export function ReaderChapterButton({color}: {color:string}) {
  const header = useContext(ReaderHeaderContext);
  const {t} = useAppLanguage();
  return header && <Pressable accessibilityRole="button" accessibilityLabel={t('Chapters')} onPress={header.showChapters} style={styles.button}>
    <SymbolView name={{ios:'list.bullet',android:'list',web:'list'}} tintColor={color} size={23}/>
  </Pressable>;
}

export function ReaderHeaderControls({colors}: {colors:Palette}) {
  const header = useContext(ReaderHeaderContext);
  const {appLanguage, t} = useAppLanguage();
  if (!header) return null;
  const hindi = appLanguage === 'hi';
  const audioTitle = hindi ? 'ऑडियो नियंत्रण' : 'Audio controls';
  const audioLabel = `${audioTitle}: ${header.narrationLabel}`;
  const bookMenu = t('Book menu');
  const audioIcon = <SymbolView name={{ios:'slider.horizontal.3',android:'tune',web:'tune'}} tintColor={colors.ink} size={22}/>;
  const signal = (compact: boolean) => header.narrationError
    ? <Text style={[styles.error, compact && styles.compactError]}>!</Text>
    : header.narrationLoading ? <ActivityIndicator color={compact ? colors.accent : colors.ink} size="small"/> : null;
  const languageName = header.prayer ? t(header.language === 'en' ? 'English meaning' : header.language === 'hi' ? 'Hindi meaning' : 'Original') : header.language === 'en' ? t('English') : header.language === 'hi' ? t('Hindi') : t('Sanskrit');

  return <View style={styles.row}>
    {header.compact ? (Platform.OS === 'web' ? <Pressable accessibilityRole="button" accessibilityLabel={audioLabel}
      onPress={header.showWebAudioMenu} style={styles.button}>{signal(false) ?? audioIcon}</Pressable> : <View style={styles.compact}>
      <MenuView title={audioTitle} style={styles.button} actions={header.audioActions}
        onOpenMenu={header.enterMenu} onCloseMenu={header.exitMenu} onPressAction={event => header.onAudioAction(event.nativeEvent.event)}>
        <View accessible accessibilityRole="button" accessibilityLabel={audioLabel} style={styles.button}>{audioIcon}</View>
      </MenuView>
      {(header.narrationError || header.narrationLoading) && <View pointerEvents="none" style={[styles.signal, {backgroundColor:colors.paper}]}>{signal(true)}</View>}
    </View>) : <>
      <MusicControl color={colors.ink}/>
      <Pressable accessibilityRole="button" accessibilityLabel={header.narrationLabel} accessibilityState={{disabled:header.narrationUnavailable}}
        disabled={header.narrationUnavailable} onPress={header.toggleNarration} style={styles.button}>
        {signal(false) ?? <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          {header.readAloud ? <Path d="M9 5v14M15 5v14"/> : <Path d="M8 5v14l11-7L8 5z"/>}
        </Svg>}
      </Pressable>
    </>}
    <Pressable accessibilityRole="button" accessibilityLabel={`${hindi ? 'पाठ की भाषा बदलें। वर्तमान:' : 'Switch reading language. Current:'} ${languageName}`}
      onPress={header.switchLanguage} onLayout={event => header.measureLanguage(event.nativeEvent.layout.width)} style={[styles.language, {backgroundColor:colors.white}]}>
      <Text style={[styles.languageText, {color:colors.ink}]}>{header.prayer ? `${languageName} ▾` : header.language === 'en' ? t('English ▾') : header.language === 'hi' ? 'हिन्दी ▾' : 'संस्कृत ▾'}</Text>
    </Pressable>
    {Platform.OS === 'web' ? <Pressable accessibilityRole="button" accessibilityLabel={bookMenu} accessibilityState={{expanded:header.menuOpen}}
      onPress={header.enterMenu} style={styles.button}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round"><Path d="M5 12h.01M12 12h.01M19 12h.01"/></Svg>
    </Pressable> : <MenuView title={header.title} style={styles.button} actions={header.bookActions}
      onOpenMenu={header.enterMenu} onCloseMenu={header.exitMenu} onPressAction={event => header.onBookAction(event.nativeEvent.event)}>
      <View accessible accessibilityRole="button" accessibilityLabel={bookMenu} style={styles.button}>
        <SymbolView name={{ios:'ellipsis',android:'more_horiz',web:'more_horiz'}} tintColor={colors.ink} size={22}/>
      </View>
    </MenuView>}
  </View>;
}

const styles = StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:8},
  button:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  compact:{width:44,height:44},
  signal:{position:'absolute',left:28,top:0,width:18,height:18,borderRadius:9,alignItems:'center',justifyContent:'center'},
  error:{color:'#c53030',fontSize:22,fontWeight:'700'},
  compactError:{fontSize:15,lineHeight:18},
  language:{paddingVertical:10,paddingHorizontal:14,borderRadius:24},
  languageText:{fontWeight:'600'},
});
