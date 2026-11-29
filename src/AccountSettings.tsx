import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AccountRequestError, getAccount, loadAccountSession, requestEmailCode, signOutAccount, verifyEmailCode, type AccountSession } from './accountSession';
import type { Palette } from './readingAppearance';

export function AccountSettings({ colors, hindi }: { colors: Palette; hindi: boolean }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const working = useRef(false);
  const action = hindi ? (session ? 'साइन आउट' : challenge ? 'साइन इन' : 'कोड भेजें') : (session ? 'Sign out' : challenge ? 'Sign in' : 'Send code');

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const saved = await loadAccountSession();
        if (!saved) return;
        try {
          await getAccount(saved);
        } catch (error) {
          if (error instanceof AccountRequestError && error.status === 401) {
            await signOutAccount(saved);
            return;
          }
        }
        if (active) setSession(saved);
      } catch {
        if (active) setRestoreFailed(true);
      } finally {
        if (active) setBusy(false);
      }
    }
    void restore();
    return () => { active = false; };
  }, [restoreAttempt]);

  async function submit(resend = false) {
    if (busy || working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      if (session) {
        await signOutAccount(session);
        setSession(null);
        setEmail('');
        setChallenge(null);
        setCode('');
      } else if (challenge && !resend) {
        setSession(await verifyEmailCode(challenge, code, email.trim()));
        setCode('');
        setChallenge(null);
      } else {
        const address = email.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
          setError(hindi ? 'सही ईमेल पता डालें।' : 'Enter a valid email address.');
          return;
        }
        setChallenge(await requestEmailCode(address));
        setCode('');
      }
    } catch (error) {
      const status = error instanceof AccountRequestError ? error.status : 0;
      if (status === 429) setError(hindi ? 'कुछ देर बाद फिर कोशिश करें।' : 'Wait a moment before trying again.');
      else if (challenge && !resend && !session && (status === 400 || status === 401)) {
        setError(hindi ? 'कोड गलत है या उसकी समय सीमा समाप्त हो गई है।' : 'That code is incorrect or expired.');
      } else {
        setError(hindi ? 'यह काम पूरा नहीं हो सका। फिर कोशिश करें।' : 'Couldn’t complete this request. Try again.');
      }
    } finally {
      setBusy(false);
      working.current = false;
    }
  }

  if (restoreFailed) return <View style={styles.group}>
    <Text accessibilityRole="alert" style={{ color: colors.ink }}>{hindi ? 'खाता नहीं खुल सका।' : 'Couldn’t open your account.'}</Text>
    <Pressable accessibilityRole="button" style={styles.button} onPress={() => {
      setRestoreFailed(false);
      setBusy(true);
      setRestoreAttempt(value => value + 1);
    }}><Text style={{ color: colors.accent }}>{hindi ? 'फिर कोशिश करें' : 'Try again'}</Text></Pressable>
  </View>;

  const disabled = busy || (!session && (challenge ? code.length !== 6 : !email.trim()));
  const fieldLabel = challenge ? (hindi ? 'छह अंकों का कोड' : 'Six-digit code') : (hindi ? 'ईमेल पता' : 'Email address');
  return <View style={styles.group}>
    <Text style={[styles.description, { color: colors.muted }]}>
      {session ? (hindi ? 'इस खाते से साइन इन किया है' : 'Signed in as') : challenge
        ? (hindi ? `${email.trim()} पर भेजा गया कोड डालें।` : `Enter the code sent to ${email.trim()}.`)
        : (hindi ? 'साइन इन करने के लिए ईमेल पर एक कोड पाएं।' : 'Sign in with a code sent to your email.')}
    </Text>
    {session ? <Text selectable style={[styles.label, { color: colors.ink }]}>{session.email}</Text> : <View style={styles.field}>
      <Text style={[styles.label, { color: colors.ink }]}>{fieldLabel}</Text>
      <TextInput
        key={challenge ? 'code' : 'email'}
        accessibilityLabel={fieldLabel}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={challenge ? 'one-time-code' : 'email'}
        keyboardType={challenge ? 'number-pad' : 'email-address'}
        maxLength={challenge ? 6 : 254}
        editable={!busy}
        value={challenge ? code : email}
        onChangeText={challenge ? value => setCode(value.replace(/\D/g, '')) : setEmail}
        onSubmitEditing={() => { if (!disabled) void submit(); }}
        style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.white }]}
      />
    </View>}
    {!!error && <Text accessibilityRole="alert" style={{ color: colors.ink }}>{error}</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel={action} accessibilityState={{ busy, disabled }} disabled={disabled} onPress={() => void submit()} style={[styles.button, { backgroundColor: colors.accent, opacity: disabled && !busy ? 0.55 : 1 }]}>
      {busy ? <ActivityIndicator color={colors.onAccent} /> : <Text style={[styles.label, { color: colors.onAccent }]}>{action}</Text>}
    </Pressable>
    {challenge && !session && <View style={styles.links}>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => void submit(true)}><Text style={{ color: colors.accent }}>{hindi ? 'कोड दोबारा भेजें' : 'Resend code'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => { setChallenge(null); setCode(''); setError(''); }}><Text style={{ color: colors.accent }}>{hindi ? 'ईमेल बदलें' : 'Change email'}</Text></Pressable>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 20, width: '100%', maxWidth: 440, alignSelf: 'center', paddingVertical: 16 },
  description: { fontSize: 16, lineHeight: 24 },
  label: { fontSize: 16, fontWeight: '600' },
  field: { gap: 8 },
  input: { minHeight: 48, paddingHorizontal: 16, fontSize: 17, borderWidth: 1, borderRadius: 12 },
  button: { minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
