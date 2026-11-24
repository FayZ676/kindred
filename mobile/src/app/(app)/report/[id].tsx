import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useReport, type ReportReason } from '@/lib/connections';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'fake_profile', label: 'Fake profile or pretending to be someone else' },
  { value: 'inappropriate', label: 'Inappropriate photos or messages' },
  { value: 'harassment', label: 'Harassment or threats' },
  { value: 'scam', label: 'Scam, or asking for money' },
  { value: 'underage', label: 'Under 18' },
  { value: 'other', label: 'Something else' },
];

// Reporting goes to the Kindred team and blocks the member straight away.
// `messageId`, when present, is the message being reported.
export default function ReportScreen() {
  const theme = useTheme();
  const { id, name, messageId } = useLocalSearchParams<{ id: string; name: string; messageId?: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const report = useReport();

  const needsDetails = reason === 'other' && !details.trim();

  function submit() {
    if (!reason || needsDetails) return;
    report.mutate(
      { memberId: id, reason, details: details.trim(), messageId },
      {
        onSuccess: () => {
          Alert.alert('Thank you', `Our team will review your report. You won't see ${name} again.`);
          router.dismissTo('/');
        },
      },
    );
  }

  return (
    <FormScreen
      title={messageId ? `Report ${name}'s message` : `Report ${name}`}
      subtitle={`Only the Kindred team sees reports. Reporting also blocks ${name}: you won't see or hear from each other again.`}
      error={report.error?.message}
      footer={
        <Button
          title="Report and block"
          onPress={submit}
          disabled={!reason || needsDetails}
          loading={report.isPending}
        />
      }>
      <View accessibilityRole="radiogroup" style={styles.reasons}>
        {REASONS.map((r) => {
          const selected = r.value === reason;
          return (
            <Pressable
              key={r.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setReason(r.value)}
              style={[
                styles.reason,
                { borderColor: selected ? theme.text : theme.backgroundSelected },
              ]}>
              <ThemedText type={selected ? 'smallBold' : 'small'}>{r.label}</ThemedText>
            </Pressable>
          );
        })}
      </View>
      <TextField
        accessibilityLabel="Details"
        placeholder={reason === 'other' ? 'What happened? (required)' : 'Anything else we should know? (optional)'}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={2000}
        style={styles.details}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  reasons: {
    gap: Spacing.two,
  },
  reason: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  details: {
    minHeight: 120,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    textAlignVertical: 'top',
    fontSize: 16,
  },
});
