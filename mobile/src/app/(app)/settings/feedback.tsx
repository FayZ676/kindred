import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, StyleSheet } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { Button } from '@/components/ui/button';
import { Choices } from '@/components/ui/choices';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { Enums } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

const KINDS = [
  { value: 'idea', label: 'An idea' },
  { value: 'bug', label: 'Something broke' },
  { value: 'other', label: 'Something else' },
] as const;

// Goes to the team (the feedback table), with the platform and app version
// so bug reports can be reproduced.
export default function FeedbackScreen() {
  const [kind, setKind] = useState<Enums<'feedback_kind'>>('idea');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    setError(null);
    const { error } = await supabase.from('feedback').insert({
      kind,
      body: body.trim(),
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? null,
    });
    setSending(false);
    if (error) {
      setError(error.message);
      return;
    }
    Alert.alert('Thank you', 'The Kindred team reads every message.');
    router.back();
  }

  return (
    <FormScreen
      title="Send feedback"
      subtitle="Kindred is young, and what you tell us shapes it."
      error={error}
      footer={<Button title="Send" onPress={send} disabled={!body.trim()} loading={sending} />}>
      <Choices accessibilityLabel="Kind of feedback" options={KINDS} selected={kind} onSelect={setKind} />
      <TextField
        accessibilityLabel="Your feedback"
        placeholder={kind === 'bug' ? 'What happened, and what did you expect?' : 'Tell us what you think'}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={5000}
        style={styles.body}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  body: {
    minHeight: 160,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    textAlignVertical: 'top',
    fontSize: 16,
  },
});
