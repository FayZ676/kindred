import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Fonts, Spacing } from '@/constants/theme';
import { usePartWays } from '@/lib/connections';

// Ending a connection always comes with a note to the other member. The
// conversation stays readable for both, but closes to new messages.
export default function PartWaysScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const [note, setNote] = useState('');
  const partWays = usePartWays();

  function submit() {
    partWays.mutate(
      { connectionId: id, note: note.trim() },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <FormScreen
      title={`Before you part ways, what would you like ${name} to know?`}
      subtitle={`${name} will see this note at the end of your conversation.`}
      error={partWays.error?.message}
      footer={
        <Button
          title="Part ways"
          onPress={submit}
          disabled={!note.trim()}
          loading={partWays.isPending}
        />
      }>
      <TextField
        accessibilityLabel={`Note to ${name}`}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={2000}
        autoFocus
        style={styles.note}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  note: {
    minHeight: 200,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    textAlignVertical: 'top',
    fontFamily: Fonts.serif,
    fontSize: 17,
    lineHeight: 24,
  },
});
