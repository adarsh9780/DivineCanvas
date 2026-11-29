import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Palette } from './readingAppearance';
import { REPORT_MAX_LENGTH } from './translationReports';

type Props = {
  reference: string;
  colors: Palette;
  hindi: boolean;
  onClose: () => void;
  onSend: (message: string) => Promise<void>;
};

export function TranslationReportSheet({ reference, colors, hindi, onClose, onSend }: Props) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const insets = useSafeAreaInsets();
  const title = hindi ? 'अनुवाद की समस्या बताएं' : 'Report a translation issue';
  const label = hindi ? 'समस्या या सुझाया गया सुधार' : 'Issue or suggested correction';
  const disabled = pending || !message.trim();

  async function send() {
    if (sending.current || disabled) return;
    sending.current = true;
    setPending(true);
    setError(false);
    try {
      await onSend(message);
    } catch {
      setError(true);
      setPending(false);
      sending.current = false;
    }
  }

  function close() {
    if (!sending.current) onClose();
  }

  return (
    <Modal animationType="slide" transparent onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.position}>
          <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.white, paddingBottom: Math.max(24, insets.bottom) }]}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{title}</Text>
              <Text style={{ color: colors.muted }}>{reference}</Text>
            </View>
            <TextInput
              accessibilityLabel={label}
              placeholder={label}
              placeholderTextColor={colors.muted}
              multiline
              maxLength={REPORT_MAX_LENGTH}
              editable={!pending}
              value={message}
              onChangeText={setMessage}
              style={[styles.input, { backgroundColor: colors.paper, color: colors.ink, borderColor: colors.line }]}
            />
            {error && <Text accessibilityRole="alert" style={{ color: colors.ink }}>
              {hindi ? 'रिपोर्ट सहेजी नहीं जा सकी। फिर से कोशिश करें।' : 'Could not save the report. Try again.'}
            </Text>}
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" disabled={pending} onPress={close} style={styles.button}>
                <Text style={{ color: colors.muted }}>{hindi ? 'रद्द करें' : 'Cancel'}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={hindi ? 'रिपोर्ट भेजें' : 'Send report'} accessibilityState={{ busy: pending, disabled }} disabled={disabled} onPress={() => void send()} style={[styles.button, { backgroundColor: colors.accent, opacity: disabled && !pending ? 0.55 : 1 }]}>
                {pending ? <ActivityIndicator color={colors.onAccent} /> : <Text style={{ color: colors.onAccent, fontWeight: '600' }}>{hindi ? 'भेजें' : 'Send'}</Text>}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0007' },
  position: { flexGrow: 1, justifyContent: 'flex-end' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 560, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 },
  heading: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700' },
  input: { minHeight: 120, padding: 16, borderWidth: 1, borderRadius: 12, textAlignVertical: 'top', fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12 },
  button: { minHeight: 44, minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22 },
});
