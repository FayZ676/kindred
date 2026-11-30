import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

const CODE_LENGTH = 6;
const RESEND_AFTER_SECONDS = 30;

// Step two: the code texted to the member. Verifying it signs them in, and
// the root layout then switches to the app on its own.
export default function VerifyScreen() {
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  // Reached without a number (e.g. restored after signing out): start over.
  if (!phone) return <Redirect href="/sign-in" />;
  return <VerifyCode phone={phone} />;
}

function VerifyCode({ phone }: { phone: string }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_AFTER_SECONDS);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function verify(token: string) {
    setVerifying(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    // On success the session changes and this screen unmounts.
    if (error) {
      setVerifying(false);
      setCode('');
      setError(authErrorMessage(error));
    }
  }

  function onChangeCode(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  async function resend() {
    setError(null);
    setResendIn(RESEND_AFTER_SECONDS);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) setError(authErrorMessage(error));
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.content}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Enter your code</ThemedText>
            <ThemedText themeColor="textSecondary">We sent a {CODE_LENGTH}-digit code to {phone}.</ThemedText>
          </View>

          <TextField
            accessibilityLabel="Verification code"
            value={code}
            onChangeText={onChangeCode}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={CODE_LENGTH}
            autoFocus
            editable={!verifying}
            style={styles.codeInput}
          />

          {error && <ThemedText themeColor="danger">{error}</ThemedText>}

          <Button
            title="Verify"
            onPress={() => verify(code)}
            disabled={code.length !== CODE_LENGTH}
            loading={verifying}
          />
          <Button
            variant="plain"
            title={resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
            onPress={resend}
            disabled={resendIn > 0 || verifying}
          />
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
  codeInput: {
    fontSize: 28,
    letterSpacing: 12,
    textAlign: 'center',
  },
});
