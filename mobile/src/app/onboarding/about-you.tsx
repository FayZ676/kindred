import DatePicker from '@expo/ui/community/datetime-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Choices } from '@/components/ui/choices';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ageOn, useDraft } from '@/lib/onboarding-draft';

const GENDERS = [
  { value: 'male', label: 'Man' },
  { value: 'female', label: 'Woman' },
] as const;

function yearsAgo(years: number) {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date;
}

export default function AboutYouScreen() {
  const { draft, update } = useDraft();
  const [birthday, setBirthday] = useState(draft.birthday);
  const [name, setName] = useState(draft.name);
  const [gender, setGender] = useState(draft.gender);

  const tooYoung = birthday !== null && ageOn(birthday) < 18;
  const complete = name.trim().length > 0 && birthday !== null && !tooYoung && gender !== null;

  function next() {
    if (!complete) return;
    update({ name: name.trim(), birthday, gender });
    router.push('/onboarding/location');
  }

  return (
    <FormScreen
      title="About you"
      subtitle="Members see your first name and age, never your birthday."
      error={tooYoung ? 'You need to be 18 or older to join Kindred.' : null}
      footer={<Button title="Continue" onPress={next} disabled={!complete} />}>
      <Field label="First name">
        <TextField
          accessibilityLabel="First name"
          value={name}
          onChangeText={setName}
          textContentType="givenName"
          autoComplete="given-name"
          autoCapitalize="words"
          maxLength={50}
          autoFocus
        />
      </Field>

      <Field label="Birthday">
        <BirthdayPicker value={birthday} onChange={setBirthday} />
      </Field>

      <Field label="I am a">
        <Choices accessibilityLabel="Gender" options={GENDERS} selected={gender ?? undefined} onSelect={setGender} />
      </Field>
    </FormScreen>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
    </View>
  );
}

// iOS shows a compact picker inline. Android's picker is a dialog that opens
// when mounted, so it is mounted only while choosing.
function BirthdayPicker({ value, onChange }: { value: Date | null; onChange: (date: Date) => void }) {
  const theme = useTheme();
  const [choosing, setChoosing] = useState(false);
  const shown = value ?? yearsAgo(25);

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.iosPicker}>
        <DatePicker
          value={shown}
          mode="date"
          display="compact"
          maximumDate={new Date()}
          onValueChange={(_event, date) => onChange(date)}
        />
      </View>
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose birthday"
        onPress={() => setChoosing(true)}
        style={[styles.androidField, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText themeColor={value ? 'text' : 'textSecondary'}>
          {value ? value.toLocaleDateString() : 'Choose your birthday'}
        </ThemedText>
      </Pressable>
      {choosing && (
        <DatePicker
          value={shown}
          mode="date"
          maximumDate={new Date()}
          onValueChange={(_event, date) => {
            setChoosing(false);
            onChange(date);
          }}
          onDismiss={() => setChoosing(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  iosPicker: {
    alignItems: 'flex-start',
  },
  androidField: {
    minHeight: 50,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
});
