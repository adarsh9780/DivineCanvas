import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAppLanguage } from './AppLanguage';
import type { Palette } from './readingAppearance';

export function SignInPrompt({colors, dismiss, signIn}: {colors: Palette; dismiss(): void; signIn(): void}) {
  const {t} = useAppLanguage();

  return <Modal animationType="fade" presentationStyle="fullScreen" onRequestClose={dismiss}>
    <SafeAreaView style={[styles.screen, {backgroundColor:colors.paper}]}>
      <StatusBar style={colors.dark ? 'light' : 'dark'}/>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, {color:colors.ink}]}>
            {t("Pick up where you left off")}
          </Text>
          <Text style={[styles.description, {color:colors.muted}]}>
            {t("Sign in to sync your reading position across devices.")}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={signIn} style={[styles.action, {backgroundColor:colors.accent}]}>
            <Text style={[styles.label, {color:colors.onAccent}]}>{t("Sign in")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={dismiss} style={styles.action}>
            <Text style={[styles.label, {color:colors.ink}]}>{t("Continue without signing in")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen:{flex:1},
  content:{flexGrow:1,justifyContent:'center',alignItems:'center',gap:32,padding:24},
  copy:{width:'100%',maxWidth:400,gap:12},
  title:{fontSize:32,fontWeight:'700',textAlign:'center'},
  description:{fontSize:16,lineHeight:24,textAlign:'center'},
  actions:{width:'100%',maxWidth:400,gap:8},
  action:{minHeight:48,justifyContent:'center',paddingHorizontal:16,paddingVertical:12,borderRadius:12},
  label:{fontSize:16,fontWeight:'600',textAlign:'center'},
});
