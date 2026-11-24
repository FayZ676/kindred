import { router } from 'expo-router';

import { LocationForm } from '@/components/location-form';
import { useDraft } from '@/lib/onboarding-draft';

export default function LocationScreen() {
  const { draft, update } = useDraft();
  return (
    <LocationForm
      title="Where are you?"
      subtitle="Members only ever see how far away you are, rounded to the kilometre."
      submitLabel="Continue"
      initial={
        draft.latitude !== null && draft.longitude !== null
          ? { latitude: draft.latitude, longitude: draft.longitude, name: draft.placeName }
          : null
      }
      onSubmit={(place) => {
        update({ latitude: place.latitude, longitude: place.longitude, placeName: place.name });
        router.push('/onboarding/preferences');
      }}
    />
  );
}
