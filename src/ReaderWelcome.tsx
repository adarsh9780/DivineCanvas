import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import type { Palette } from './readingAppearance';

export function ReaderWelcome({ colors, hindi, canSync, signedIn, onFinish }: {
  colors: Palette; hindi: boolean; canSync: boolean; signedIn: boolean; onFinish: (openAccount: boolean) => void;
}) {
  const [syncPage, setSyncPage] = useState(false);
  return <Modal animationType="fade" presentationStyle="fullScreen" onRequestClose={() => onFinish(false)}>
    <SafeAreaView style={[styles.shell, { backgroundColor: colors.paper }]}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={styles.content}>
          {!syncPage ? <Image source={require('../assets/books/gita/thumbs/background-05.jpg')} resizeMode="cover" accessible={false}
            style={[styles.image, { backgroundColor: colors.line }]}/>
            : <View style={[styles.syncIcon, { backgroundColor: colors.white, borderColor: colors.line }]}>
              <SymbolView name={{ios:'arrow.trianglehead.clockwise.rotate.90',android:'sync',web:'sync'}} size={44} tintColor={colors.accent} accessible={false}/>
            </View>}
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: colors.ink }]}>
            {syncPage ? (hindi ? 'जहाँ छोड़ा, वहीं से पढ़ें' : 'Pick up where you left off')
              : (hindi ? 'हर दिन पाँच श्लोक' : 'Five verses a day')}
          </Text>
          <Text style={[styles.description, { color: colors.muted }]}>
            {syncPage ? (hindi ? 'अपने उपकरणों पर पढ़ने की जगह याद रखने के लिए साइन इन करें और सिंक चालू करें।'
              : 'Sign in and turn on sync to resume your books across your devices.')
              : (hindi ? 'एक बार में एक श्लोक पढ़ें। कुछ पल ठहरें और अपनी गति से आगे बढ़ें।'
                : 'Set aside a quiet moment. Read one verse at a time and keep going at your own pace.')}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => {
            if (syncPage || !canSync) onFinish(syncPage);
            else setSyncPage(true);
          }} style={[styles.primary, { backgroundColor: colors.accent }]}>
            <Text style={[styles.actionText, { color: colors.onAccent }]}>
              {syncPage ? (signedIn ? (hindi ? 'सिंक सेटिंग खोलें' : 'Open sync settings') : (hindi ? 'साइन इन करें' : 'Sign in'))
                : canSync ? (hindi ? 'आगे बढ़ें' : 'Continue') : (hindi ? 'पढ़ना शुरू करें' : 'Start reading')}
            </Text>
          </Pressable>
          {canSync && <Pressable accessibilityRole="button" onPress={() => onFinish(false)} style={styles.secondary}>
            <Text style={[styles.actionText, { color: colors.ink }]}>
              {syncPage ? (hindi ? 'बिना सिंक पढ़ें' : 'Continue without sync') : (hindi ? 'अभी पढ़ें' : 'Skip to books')}
            </Text>
          </Pressable>}
        </View>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 24 },
  content: { flexGrow: 1, flexShrink: 0, justifyContent: 'center', alignItems: 'flex-start', alignSelf: 'center', width: '100%', maxWidth: 480, gap: 16, paddingBottom: 28 },
  image: { width: '100%', aspectRatio: 1.85, borderRadius: 18, marginBottom: 8 },
  syncIcon: { width: 92, height: 92, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: 24, marginBottom: 8 },
  title: { fontFamily: 'serif', fontSize: 38, fontWeight: '600' },
  description: { fontSize: 17, lineHeight: 26, maxWidth: 380 },
  actions: { gap: 8, alignSelf: 'center', width: '100%', maxWidth: 480 },
  primary: { minHeight: 52, padding: 12, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  secondary: { minHeight: 44, padding: 10, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
