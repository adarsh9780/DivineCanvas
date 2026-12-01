import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Palette } from './readingAppearance';

export type PassageNavigationItem = {
  key: string;
  title: string;
  detail: string;
  idx: number;
  progress?: {percent: number; label: string};
};

type Props = {
  items: PassageNavigationItem[];
  colors: Palette;
  onSelect(position: number): void;
  mode: 'chapters' | 'saved';
  progressLabel: string;
  emptyLabel?: string;
};

export function PassageNavigationList({items, colors, onSelect, mode, progressLabel, emptyLabel}: Props) {
  const chapters = mode === 'chapters';
  return <View style={[styles.root, {backgroundColor:colors.paper}, !chapters && styles.saved]}>
    <FlatList
      data={items}
      keyExtractor={item => item.key}
      contentContainerStyle={chapters ? styles.chapters : undefined}
      contentInsetAdjustmentBehavior={chapters ? 'automatic' : undefined}
      ListEmptyComponent={emptyLabel ? <Text style={[styles.empty, {color:colors.muted}]}>{emptyLabel}</Text> : undefined}
      renderItem={({item}) => <Pressable
        accessibilityRole="button" onPress={() => onSelect(item.idx)}
        style={({pressed}) => [styles.row, {borderColor:colors.line}, chapters && pressed && {opacity:0.65}]}>
        <View style={styles.root}>
          <Text style={[styles.detail, {color:colors.accent}]}>{item.detail}</Text>
          <Text style={[styles.title, {color:colors.ink}]} numberOfLines={2}>{item.title}</Text>
          {item.progress && <View style={styles.progress}>
            <View style={styles.labels}>
              <Text style={[styles.progressText, {color:colors.muted}]}>{item.progress.label}</Text>
              <Text style={[styles.progressText, {color:colors.muted}]}>{item.progress.percent}%</Text>
            </View>
            <View accessibilityRole="progressbar" accessibilityLabel={`${progressLabel}: ${item.progress.label}`}
              accessibilityValue={{min:0,max:100,now:item.progress.percent}} style={[styles.track, {backgroundColor:colors.line}]}>
              <View style={[styles.fill, {backgroundColor:colors.accent,width:`${item.progress.percent}%`}]}/>
            </View>
          </View>}
        </View>
        {!chapters && <Text style={[styles.arrow, {color:colors.muted}]}>↗</Text>}
      </Pressable>}
    />
  </View>;
}

const styles = StyleSheet.create({
  root:{flex:1},
  saved:{paddingHorizontal:28,paddingTop:12},
  chapters:{paddingHorizontal:28,paddingBottom:24},
  empty:{lineHeight:24,marginTop:24},
  row:{paddingVertical:20,borderBottomWidth:1,flexDirection:'row',alignItems:'center',gap:16},
  detail:{fontSize:10,letterSpacing:1,fontWeight:'700'},
  title:{fontSize:18,lineHeight:26,marginTop:8,fontFamily:'serif'},
  arrow:{fontSize:22},
  progress:{marginTop:16,gap:8},
  labels:{flexDirection:'row',justifyContent:'space-between',gap:8},
  progressText:{fontSize:13},
  track:{height:4,borderRadius:2,overflow:'hidden'},
  fill:{height:'100%',borderRadius:2},
});
