import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { authErrorMessage } from '@/lib/auth-errors';
import { stepRoutes } from '@/lib/onboarding';
import { supabase } from '@/lib/supabase';

const CODE_LENGTH = 6;
const RESEND_AFTER_SECONDS = 30;

export default function EmailCodeScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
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
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email_change' });
    setVerifying(false);
    if (error) {
      setCode('');
      setError(authErrorMessage(error));
      return;
    }
    router.replace(stepRoutes.details);
  }

  function onChangeCode(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  async function resend() {
    setError(null);
    setResendIn(RESEND_AFTER_SECONDS);
    const { error } = await supabase.auth.updateUser({ email });
    if (error) setError(authErrorMessage(error));
  }

  return (
    <FormScreen
      title="Check your email"
      subtitle={`Enter the ${CODE_LENGTH}-digit code we sent to ${email}.`}
      error={error}
      footer={
        <>
          <Button
            title="Confirm"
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
        </>
      }>
      <TextField
        accessibilityLabel="Confirmation code"
        value={code}
        onChangeText={onChangeCode}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus
        editable={!verifying}
        style={styles.codeInput}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  codeInput: {
    fontSize: 28,
    letterSpacing: 12,
    textAlign: 'center',
  },
});
