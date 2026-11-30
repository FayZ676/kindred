import * as Notifications from 'expo-notifications';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { storeName } from '@/lib/purchases';
import { supabase } from '@/lib/supabase';

// Deletes the account for good through the delete-account Edge Function,
// which removes the member's photos and then their auth user (taking the
// profile, answers, connections and messages with it).
export default function DeleteAccountScreen() {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteAccount() {
    setDeleting(true);
    setError(null);
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) {
      setDeleting(false);
      setError("Couldn't delete your account. Please try again, or contact the Kindred team.");
      return;
    }
    await Notifications.setBadgeCountAsync(0).catch(() => {});
    // The account is gone on the server, so only the local session is left to clear.
    await supabase.auth.signOut({ scope: 'local' });
  }

  function confirm() {
    Alert.alert('Delete your account?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteAccount },
    ]);
  }

  return (
    <FormScreen
      title="Delete your account"
      error={error}
      footer={<Button title="Delete my account" onPress={confirm} loading={deleting} />}>
      <View style={styles.points}>
        <ThemedText>Deleting your account permanently removes:</ThemedText>
        <ThemedText themeColor="textSecondary">• Your profile, photos and answers</ThemedText>
        <ThemedText themeColor="textSecondary">• Your connections and every conversation in them</ThemedText>
        <ThemedText themeColor="textSecondary">• Your phone number and email from Kindred</ThemedText>
        <ThemedText>
          Deleting your account doesn&apos;t cancel your membership. Cancel it first in your{' '}
          {storeName} settings, or you&apos;ll keep being charged.
        </ThemedText>
        <ThemedText>
          The people you&apos;ve talked with will no longer see you or your messages. If you only need a
          break, you can pause your profile in settings instead.
        </ThemedText>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  points: {
    gap: Spacing.two,
  },
});
