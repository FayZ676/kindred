import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/lib/auth-errors';
import { checkPhone } from '@/lib/phone';
import { OUTSIDE_MESSAGE } from '@/lib/region';
import { supabase } from '@/lib/supabase';

// Step one of signing in or joining: the member's phone number. Supabase
// texts a code and creates the account on first sign-in.
export default function SignInScreen() {
  const [number, setNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const check = checkPhone(number);
  const phone = check.ok ? check.e164 : null;
  const outside = !check.ok && check.reason === 'outside';

  async function sendCode() {
    if (!phone) return;
    setSending(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    setSending(false);
    if (error) {
      setError(authErrorMessage(error));
      return;
    }
    router.push({ pathname: '/verify', params: { phone } });
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.content}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Kindred</ThemedText>
            <ThemedText themeColor="textSecondary">
              Enter your phone number. We&apos;ll text you a code to sign in.
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              During the beta, Kindred is in the US and Canada.
            </ThemedText>
          </View>

          <View style={styles.phoneRow}>
            <ThemedText style={styles.countryCode} accessibilityLabel="Country code plus 1">
              +1
            </ThemedText>
            <TextField
              accessibilityLabel="Phone number"
              placeholder="Phone number"
              value={number}
              onChangeText={setNumber}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              autoFocus
              returnKeyType="send"
              onSubmitEditing={sendCode}
              style={styles.numberInput}
            />
          </View>

          {outside && <ThemedText themeColor="danger">{OUTSIDE_MESSAGE}</ThemedText>}
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}

          <Button title="Send code" onPress={sendCode} disabled={!phone} loading={sending} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  countryCode: {
    alignSelf: 'center',
    fontSize: 18,
  },
  numberInput: {
    flex: 1,
  },
});
