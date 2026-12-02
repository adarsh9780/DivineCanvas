import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useAppLanguage } from './AppLanguage';
import type { Palette } from './readingAppearance';

export function BooksSyncBanner({colors, dismiss, signIn}: {colors: Palette; dismiss(): void; signIn(): void}) {
  const {appLanguage} = useAppLanguage();
  return (
    <View style={[syncBannerStyles.panel, {backgroundColor: colors.white, borderColor: colors.line}]}>
      <View style={syncBannerStyles.row}>
        <View style={syncBannerStyles.copy}>
          <Text accessibilityRole="header" style={[syncBannerStyles.title, {color: colors.ink}]}>
            {appLanguage === 'hi' ? 'दूसरे डिवाइस पर पढ़ना जारी रखें' : 'Pick up where you left off'}
          </Text>
          <Text style={[syncBannerStyles.description, {color: colors.muted}]}>
            {appLanguage === 'hi' ? 'अपने डिवाइसों पर पढ़ने की जगह सिंक करने के लिए साइन इन करें।' : 'Sign in to sync your reading position across devices.'}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={appLanguage === 'hi' ? 'सुझाव बंद करें' : 'Dismiss sign-in suggestion'}
          onPress={dismiss} style={syncBannerStyles.close}>
          <SymbolView name={{ios:'xmark', android:'close', web:'close'}} size={16} tintColor={colors.muted}/>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={signIn} style={syncBannerStyles.action}>
        <Text style={[syncBannerStyles.actionText, {color: colors.accent}]}>{appLanguage === 'hi' ? 'साइन इन करें' : 'Sign in'}</Text>
      </Pressable>
    </View>
  );
}

const syncBannerStyles = StyleSheet.create({
  panel: {padding:16, paddingBottom:8, marginBottom:12, borderRadius:16, borderWidth:StyleSheet.hairlineWidth},
  row: {flexDirection:'row', alignItems:'flex-start', gap:8},
  copy: {flex:1, gap:4},
  title: {fontSize:17, fontWeight:'600'},
  description: {fontSize:14, lineHeight:21},
  close: {width:44, height:44, marginTop:-8, marginRight:-8, alignItems:'center', justifyContent:'center'},
  action: {alignSelf:'flex-start', minHeight:44, justifyContent:'center', paddingHorizontal:8, marginLeft:-8},
  actionText: {fontSize:15, fontWeight:'600'},
});

