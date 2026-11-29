import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Choices } from '@/components/ui/choices';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { radiusOptions } from '@/lib/distance';

export type Preferences = { minAge: number; maxAge: number; distanceKm: number | null };

type PreferencesFormProps = {
  title: string;
  subtitle: string;
  submitLabel: string;
  initial: Preferences;
  // May throw; the message is shown to the member.
  onSubmit: (preferences: Preferences) => Promise<void> | void;
};

const toAge = (text: string) => (/^\d+$/.test(text) ? Number(text) : null);

// Who the member hopes to meet: an age window and a distance. Onboarding and
// settings both use it.
export function PreferencesForm({ title, subtitle, submitLabel, initial, onSubmit }: PreferencesFormProps) {
  const [minAge, setMinAge] = useState(String(initial.minAge));
  const [maxAge, setMaxAge] = useState(String(initial.maxAge));
  const [distanceKm, setDistanceKm] = useState(initial.distanceKm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const min = toAge(minAge);
  const max = toAge(maxAge);
  const ageError =
    min === null || max === null
      ? null
      : min < 18
        ? 'The youngest age you can choose is 18.'
        : min > max
          ? 'The first age should be the younger one.'
          : null;
  const valid = min !== null && max !== null && ageError === null;

  async function submit() {
    if (!valid) return;
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ minAge: min, maxAge: max, distanceKm });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScreen
      title={title}
      subtitle={subtitle}
      error={ageError ?? error}
      footer={<Button title={submitLabel} onPress={submit} disabled={!valid} loading={saving} />}>
      <View style={styles.field}>
        <ThemedText type="smallBold">Age</ThemedText>
        <View style={styles.ageRow}>
          <TextField
            accessibilityLabel="Youngest age"
            value={minAge}
            onChangeText={setMinAge}
            keyboardType="number-pad"
            maxLength={3}
            style={styles.ageInput}
          />
          <ThemedText themeColor="textSecondary">to</ThemedText>
          <TextField
            accessibilityLabel="Oldest age"
            value={maxAge}
            onChangeText={setMaxAge}
            keyboardType="number-pad"
            maxLength={3}
            style={styles.ageInput}
          />
        </View>
      </View>

      <View style={styles.field}>
        <ThemedText type="smallBold">Distance</ThemedText>
        <Choices
          accessibilityLabel="Distance"
          options={radiusOptions(initial.distanceKm)}
          selected={distanceKm}
          onSelect={setDistanceKm}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  ageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  ageInput: {
    width: 80,
    textAlign: 'center',
  },
});
