import { router } from 'expo-router';
import { useState } from 'react';

import { FormScreen } from '@/components/form-screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { signOut } from '@/lib/push';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Members join by phone; the email is a second confirmed contact and the
// way the team reaches them. Supabase emails a code to confirm it.
export default function EmailScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const valid = EMAIL.test(email.trim());

  async function sendCode() {
    if (!valid) return;
    const address = email.trim().toLowerCase();
    setSending(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ email: address });
    setSending(false);
    if (error) {
      setError(
        error.code === 'email_exists'
          ? 'That email belongs to another Kindred account. Use a different email, or contact the Kindred team if it should be yours.'
          : authErrorMessage(error),
      );
      return;
    }
    router.push({ pathname: '/onboarding/email-code', params: { email: address } });
  }

  return (
    <FormScreen
      title="Your email"
      subtitle="We'll send a code to confirm it. It's never shown to other members."
      error={error}
      footer={
        <>
          <Button title="Send code" onPress={sendCode} disabled={!valid} loading={sending} />
          <Button variant="plain" title="Sign out" onPress={signOut} />
        </>
      }>
      <TextField
        accessibilityLabel="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        returnKeyType="send"
        onSubmitEditing={sendCode}
      />
    </FormScreen>
  );
}
