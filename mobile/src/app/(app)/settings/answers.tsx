import { router } from 'expo-router';

import { AnswersForm } from '@/components/answers-form';
import { useOwnProfileChanged } from '@/lib/own-profile';

export default function EditAnswersScreen() {
  const changed = useOwnProfileChanged();
  return (
    <AnswersForm
      title="About you"
      submitLabel="Save"
      onSaved={() => {
        changed();
        router.back();
      }}
    />
  );
}
