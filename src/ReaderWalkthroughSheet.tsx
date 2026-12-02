import { BottomSheet, RNHostView } from '@expo/ui';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppLanguage } from './AppLanguage';
import type { Palette } from './readingAppearance';

type Props = {
  colors: Palette;
  visible: boolean;
  walkthroughStep: number;
  walkthroughSaving: boolean;
  onDismiss(): void;
  finishWalkthrough(): Promise<void>;
  onStepChange(step: number): void;
};

export function ReaderWalkthroughSheet({colors, visible, walkthroughStep, walkthroughSaving, onDismiss, finishWalkthrough, onStepChange}: Props) {
  const {appLanguage} = useAppLanguage();
  const {height} = useWindowDimensions();
  const styles = createStyles(colors);
  return <BottomSheet isPresented={visible} onDismiss={onDismiss} snapPoints={Platform.OS==='ios' ? [{height:Math.min(height*0.7, walkthroughStep===0 ? 390 : 310)},'full'] : ['half','full']} containerColor={colors.white} contentPadding={0}>
      <RNHostView><ScrollView nestedScrollEnabled style={{height:Platform.OS==='ios' ? Math.max(200,Math.min(height*0.7-40, walkthroughStep===0 ? 350 : 270)) : Math.max(260,Math.min(height*0.45,560))}} contentContainerStyle={{paddingHorizontal:24,paddingTop:20,paddingBottom:24}}><View accessibilityViewIsModal style={{gap:20,maxWidth:480,width:'100%',alignSelf:'center'}}>
          <Text accessibilityLiveRegion="polite" style={{fontSize:14,color:colors.muted}}>{appLanguage==='hi' ? `${walkthroughStep+1} / 3 · ${2-walkthroughStep} शेष` : `${walkthroughStep+1} / 3 · ${2-walkthroughStep} remaining`}</Text>
          {walkthroughStep===0 ? <>
          <View style={{gap:8}}><Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:colors.ink}}>{appLanguage==='hi'?'पूरी स्क्रीन पर पढ़ें':'Read full screen'}</Text><Text style={{fontSize:15,lineHeight:23,color:colors.muted}}>{appLanguage==='hi'?'पढ़ते समय दो उंगलियों से स्क्रीन पर पिंच करें।':'Use two fingers while reading to change the view.'}</Text></View>
          <View style={{gap:16}}><View style={{flexDirection:'row',alignItems:'center',gap:16}}><Svg width={38} height={38} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d="M8 8 3 3m0 0v4m0-4h4M16 16l5 5m0 0v-4m0 4h-4"/></Svg><View style={{flex:1,gap:4}}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'उंगलियाँ फैलाएँ':'Spread fingers apart'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'पूरी स्क्रीन पर पढ़ें।':'Hide controls for full-screen reading.'}</Text></View></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:16}}><Svg width={38} height={38} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 3l5 5m0 0V4m0 4H4m17 13-5-5m0 0v4m0-4h4"/></Svg><View style={{flex:1,gap:4}}><Text style={styles.settingsMenuTitle}>{appLanguage==='hi'?'उंगलियाँ पास लाएँ':'Pinch fingers together'}</Text><Text style={styles.settingsMenuDescription}>{appLanguage==='hi'?'रीडिंग नियंत्रण वापस लाएँ।':'Bring the reading controls back.'}</Text></View></View></View>
          </> : walkthroughStep===1 ? <View style={{gap:12}}><Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:colors.ink}}>{appLanguage==='hi'?'अध्याय में आगे बढ़ें':'Navigate a chapter'}</Text><Text style={{fontSize:15,lineHeight:23,color:colors.muted}}>{appLanguage==='hi'?'श्लोक बदलने के लिए ऊपर या नीचे स्वाइप करें। किसी श्लोक पर जाने के लिए नीचे अध्याय संख्या को छुएँ और उंगली खींचें।':'Swipe up or down to move between passages. Touch the chapter reference at the bottom and drag to jump within the chapter.'}</Text></View> : <View style={{gap:12}}><Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:colors.ink}}>{appLanguage==='hi'?'पढ़ने की भाषा बदलें':'Switch reading languages'}</Text><Text style={{fontSize:15,lineHeight:23,color:colors.muted}}>{appLanguage==='hi'?'उपलब्ध भाषाओं के बीच बदलने के लिए पढ़ने की स्क्रीन पर एक बार छुएँ। किसी अंग्रेज़ी शब्द का अर्थ देखने के लिए उस पर दो बार छुएँ।':'Tap the reading screen once to switch between available languages. Double-tap an English word to look it up.'}</Text></View>}
          <Text style={{fontSize:13,lineHeight:20,color:colors.muted}}>{appLanguage==='hi'?'इसे आप सेटिंग में फिर से देख सकते हैं।':'You can reset this guide in Settings.'}</Text>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:12,flexWrap:'wrap'}}><Pressable accessibilityRole="button" disabled={walkthroughSaving} onPress={() => void finishWalkthrough()} style={styles.button}><Text style={{fontSize:15,color:colors.muted}}>{appLanguage==='hi'?'छोड़ें':'Skip'}</Text></Pressable>{walkthroughStep>0 && <Pressable accessibilityRole="button" disabled={walkthroughSaving} onPress={() => onStepChange(walkthroughStep-1)} style={styles.button}><Text style={{fontSize:15,color:colors.muted}}>{appLanguage==='hi'?'पीछे':'Back'}</Text></Pressable>}<Pressable accessibilityRole="button" disabled={walkthroughSaving} onPress={() => {if (walkthroughStep<2) onStepChange(walkthroughStep+1); else void finishWalkthrough();}} style={[styles.button,styles.buttonPrimary]}><Text style={{fontSize:15,fontWeight:'600',color:colors.onAccent}}>{walkthroughStep<2 ? (appLanguage==='hi'?'आगे':'Next') : (appLanguage==='hi'?'समझ गया':'Got it')}</Text></Pressable></View>
        </View></ScrollView></RNHostView>
    </BottomSheet>;
}

const createStyles = (colors:Palette) => StyleSheet.create({
  button:{paddingVertical:12,paddingHorizontal:18,borderRadius:20},
  buttonPrimary:{backgroundColor:colors.accent},
  settingsMenuTitle:{fontSize:16,fontWeight:'600',color:colors.ink},
  settingsMenuDescription:{fontSize:14,color:colors.muted},
});
