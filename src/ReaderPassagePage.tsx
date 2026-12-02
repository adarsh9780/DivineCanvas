import { useMemo, type PropsWithChildren } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView as TabSafeAreaView } from 'react-native-screens/experimental';
import * as Clipboard from 'expo-clipboard';
import { SymbolView } from 'expo-symbols';
import Svg, { Path } from 'react-native-svg';
import { useAppLanguage } from './AppLanguage';
import { PassageBody } from './PassageBody';
import { ReaderPassageText } from './ReaderPassageText';
import { selectedLookupWord } from './lookupGesture';
import type { Passage, ReadingLanguage } from './book';
import type { Palette } from './readingAppearance';
import type { useReaderInteractions } from './useReaderInteractions';

function ReaderBottomArea({children, paddingBottom}: PropsWithChildren<{paddingBottom:number}>) {
  if (Platform.OS === 'android') return <View style={{flex:0,paddingBottom}}>{children}</View>;
  return <TabSafeAreaView edges={{bottom:true}} style={{flex:0,paddingBottom}}>{children}</TabSafeAreaView>;
}

type Props = Pick<ReturnType<typeof useReaderInteractions>,
  'passageTouches' | 'selectedWord' | 'selectPassageWord' | 'copySelection' | 'protectSelection' | 'clearSelection' | 'suppressPassageTap'> & {
  item:Passage;
  language:ReadingLanguage;
  colors:Palette;
  height:number;
  width:number;
  fontSize:number;
  fontScale:number;
  active:boolean;
  loading:boolean;
  immersive:boolean;
  useBookImages:boolean;
  bookTextError:boolean;
  sharingId:string | null;
  actionsHidden:boolean;
  saved:boolean;
  hasNote:boolean;
  registerContinuation(navigator:{advance():boolean; hasMore():boolean} | null):void;
  onContinuationChange():void;
  showWord(word:string, language:ReadingLanguage):Promise<void>;
  changeImmersive(value:boolean):void;
  toggle(id:string):Promise<void>;
  openNote(id:string):void;
  sharePassage(passage:Passage):Promise<void>;
};

export function ReaderPassagePage({
  item, language, colors, height, width, fontSize, fontScale, active, loading, immersive, useBookImages,
  bookTextError, sharingId, actionsHidden, saved, hasNote, registerContinuation, onContinuationChange,
  passageTouches, selectedWord, selectPassageWord, copySelection, protectSelection, clearSelection,
  suppressPassageTap, showWord, changeImmersive, toggle, openNote, sharePassage,
}: Props) {
  const insets = useSafeAreaInsets();
  const {appLanguage, t} = useAppLanguage();
  const styles = useMemo(() => createPageStyles(colors), [colors]);
  const hindi = appLanguage === 'hi';
  const topPadding = immersive ? Math.max(24,insets.top+12) : 24;
  const selection = selectedWord?.passageId === item.id && selectedWord.language === language ? selectedWord : undefined;
  const lookupWord = selection ? selectedLookupWord(item[language], selection.start, selection.end) : '';
  const textStyle = [styles.passage, useBookImages && styles.imagePassage];
  const sharing = sharingId === item.id;

  return (
    <View {...passageTouches(item.id,active)} style={[
      styles.page, useBookImages && styles.transparentPage,
      {height, paddingTop:topPadding, paddingBottom:Math.max(24,insets.bottom+12)},
    ]}>
      {loading && <View style={{position:'absolute',alignSelf:'center',top:'45%'}}>
        {bookTextError
          ? <Text style={{color:colors.muted}}>{t("Could not load this passage. Please reopen the book.")}</Text>
          : <ActivityIndicator color={colors.accent}/>}
      </View>}
      <PassageBody
        key={`${item.id}-${language}-${fontSize}-${width}-${fontScale}-${loading}`}
        active={active} registerNavigation={registerContinuation} onPartChange={onContinuationChange}
        text={item[language]} fontSize={fontSize} pageContentHeight={Math.max(0,height-2*topPadding)}
        textStyle={textStyle} continuationColor={useBookImages ? '#ffffff' : colors.muted}
        renderText={(chunk, offset, size) => (
          <ReaderPassageText
            accessibilityLabel={chunk} accessibilityHint={t("Use the copy passage action to copy all text.")}
            accessibilityActions={[
              {name:'copyPassage', label:t("Copy passage")},
              {name:'toggleImmersive', label:immersive
                ? (hindi ? 'रीडिंग नियंत्रण दिखाएँ' : 'Show reading controls')
                : (hindi ? 'पूर्ण स्क्रीन में पढ़ें' : 'Read full screen')},
            ]}
            onAccessibilityAction={event => {
              const {actionName} = event.nativeEvent;
              if (actionName === 'toggleImmersive') changeImmersive(!immersive);
              if (actionName === 'copyPassage') {
                void Clipboard.setStringAsync(item[language])
                  .catch(() => Alert.alert(t("Could not copy text"), t("Please try again.")));
              }
            }}
            selectable style={[...textStyle,{fontSize:size,lineHeight:Math.round(size*1.5)}]}
            chunk={chunk} offset={offset} interactive={active} selection={selection}
            highlight={{background:colors.accent, foreground:colors.onAccent}}
            onSelectWord={(segment,x,y) => selectPassageWord(item,segment,x,y,Date.now())}
          />
        )}
        renderTools={() => selection && !sharing && (
          <View style={styles.selectionTools}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Copy selected text")}
              onPress={() => void copySelection(item,Date.now())} style={styles.selectionButton}>
              <Text style={styles.selectionButtonText}>{t("Copy")}</Text>
            </Pressable>
            {!!lookupWord && <Pressable accessibilityRole="button" onPress={() => {
              protectSelection();
              void showWord(lookupWord,language);
            }} style={styles.selectionButton}><Text style={styles.selectionButtonText}>{t("Look up")}</Text></Pressable>}
            <Pressable accessibilityRole="button" accessibilityLabel={t("Clear selection")}
              onPress={clearSelection} style={styles.selectionButton}>
              <Text style={styles.selectionButtonText}>{t("Done")}</Text>
            </Pressable>
            <Text style={styles.selectionHint}>{t("Tap another word to extend")}</Text>
          </View>
        )}
      />
      {!immersive && <ReaderBottomArea paddingBottom={Platform.OS === 'web' ? 0 : Math.max(insets.bottom,16)}>
        <View style={styles.pageBottom}>
          <View pointerEvents={actionsHidden ? 'none' : 'auto'} accessibilityElementsHidden={actionsHidden}
            importantForAccessibility={actionsHidden ? 'no-hide-descendants' : 'auto'}
            onTouchStart={suppressPassageTap}
            style={[styles.actions,{marginBottom:72},(sharing || actionsHidden) && styles.hiddenActions]}>
            <Pressable accessibilityRole="button" accessibilityState={{selected:saved}}
              accessibilityLabel={saved ? (hindi ? 'पसंद हटाएँ' : 'Unlike verse') : (hindi ? 'पसंद करें' : 'Like verse')}
              onPress={() => void toggle(item.id)} style={styles.action}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill={saved ? colors.accent : 'none'} stroke={colors.accent}
                strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>
              </Svg>
            </Pressable>
            <Pressable accessibilityRole="button"
              accessibilityLabel={hasNote ? (hindi ? 'नोट बदलें' : 'Edit note') : (hindi ? 'नोट लिखें' : 'Write a note')}
              onPress={() => openNote(item.id)} style={styles.action}>
              <SymbolView name={{ios:hasNote ? 'bubble.left.fill' : 'bubble.left',android:hasNote ? 'chat_bubble' : 'chat_bubble_outline',web:hasNote ? 'chat_bubble' : 'chat_bubble_outline'}}
                tintColor={colors.accent} size={22}/>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Share passage image")}
              accessibilityState={{busy:sharing}} disabled={sharingId !== null || loading}
              onPress={() => void sharePassage(item)} style={styles.action}>
              <SymbolView name={{ios:'paperplane',android:'send',web:'send'}} tintColor={colors.accent} size={22}/>
            </Pressable>
          </View>
        </View>
      </ReaderBottomArea>}
    </View>
  );
}

const createPageStyles = (colors:Palette) => StyleSheet.create({
  transparentPage:{backgroundColor:'transparent'},
  imagePassage:{color:'#ffffff'},
  page:{backgroundColor:colors.paper,paddingHorizontal:28,paddingTop:24,paddingBottom:24},
  passage:{fontSize:26,lineHeight:39,color:colors.ink,fontFamily:'serif',textAlign:'center'},
  selectionTools:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginTop:24},
  selectionButton:{paddingHorizontal:14,paddingVertical:10,borderRadius:20,backgroundColor:colors.white},
  selectionButtonText:{fontSize:14,fontWeight:'600',color:colors.accent},
  selectionHint:{fontSize:12,color:colors.muted,flexBasis:'100%',marginTop:2},
  pageBottom:{flexDirection:'row',alignItems:'center',justifyContent:'center',marginTop:16},
  actions:{flexDirection:'row',gap:16},
  hiddenActions:{opacity:0},
  action:{width:44,height:44,borderRadius:22,backgroundColor:colors.white,alignItems:'center',justifyContent:'center'},
});
