import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Choices } from '@/components/ui/choices';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useMember } from '@/lib/member';
import { stepRoutes } from '@/lib/onboarding';
import { ageOn, toDateString, useDraft } from '@/lib/onboarding-draft';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

// null means anywhere: long-distance relationships are common in the community.
const DISTANCES = [
  { value: 50, label: '50 km' },
  { value: 100, label: '100 km' },
  { value: 250, label: '250 km' },
  { value: 500, label: '500 km' },
  { value: null, label: 'Anywhere' },
] as const;

type Distance = (typeof DISTANCES)[number]['value'];

const toAge = (text: string) => (/^\d+$/.test(text) ? Number(text) : null);

// The last details step: who the member hopes to meet. Creates the profile.
export default function PreferencesScreen() {
  const { session } = useSession();
  const { refresh } = useMember();
  const { draft } = useDraft();
  const ownAge = draft.birthday ? ageOn(draft.birthday) : 30;

  // Suggested from the member's own age; they confirm or change it.
  const [minAge, setMinAge] = useState(String(Math.max(18, ownAge - 5)));
  const [maxAge, setMaxAge] = useState(String(ownAge + 5));
  const [distance, setDistance] = useState<Distance>(100);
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

  async function createProfile() {
    const { name, birthday, gender, latitude, longitude } = draft;
    // Reached only through the earlier steps; if the draft was lost (the app
    // restarted mid-way), start the details again.
    if (!session || !birthday || !gender || latitude === null || longitude === null) {
      router.replace(stepRoutes.details);
      return;
    }
    if (!valid) return;

    setSaving(true);
    setError(null);
    const { error } = await supabase.from('profiles').insert({
      id: session.user.id,
      name,
      birthday: toDateString(birthday),
      gender,
      location: `SRID=4326;POINT(${longitude} ${latitude})`,
      seeking_min_age: min,
      seeking_max_age: max,
      seeking_max_distance_km: distance,
    });
    if (error) {
      setSaving(false);
      setError(error.message);
      return;
    }
    await refresh();
    router.replace(stepRoutes.photos);
  }

  return (
    <FormScreen
      title="Who you hope to meet"
      subtitle="Only you see these. You can change them any time."
      error={ageError ?? error}
      footer={<Button title="Continue" onPress={createProfile} disabled={!valid} loading={saving} />}>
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
        <Choices accessibilityLabel="Distance" options={DISTANCES} selected={distance} onSelect={setDistance} />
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
