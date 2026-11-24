import { router } from 'expo-router';
import { useState } from 'react';

import { FormScreen } from '@/components/form-screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { useMember } from '@/lib/member';
import { useUpdateOwnProfile } from '@/lib/own-profile';

export default function EditNameScreen() {
  const { profile } = useMember();
  const update = useUpdateOwnProfile();
  const [name, setName] = useState(profile?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await update({ name: name.trim() });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your name.");
      setSaving(false);
    }
  }

  return (
    <FormScreen
      title="First name"
      subtitle="This is how you appear to other members."
      error={error}
      footer={<Button title="Save" onPress={save} disabled={!name.trim()} loading={saving} />}>
      <TextField
        accessibilityLabel="First name"
        value={name}
        onChangeText={setName}
        textContentType="givenName"
        autoComplete="given-name"
        autoCapitalize="words"
        maxLength={50}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
      />
    </FormScreen>
  );
}
