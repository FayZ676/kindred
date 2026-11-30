import { router } from 'expo-router';

import { LocationForm } from '@/components/location-form';
import { useDraft } from '@/lib/onboarding-draft';
import { isInBetaRegion } from '@/lib/region';

export default function LocationScreen() {
  const { draft, update } = useDraft();
  return (
    <LocationForm
      title="Where are you?"
      subtitle="Members only ever see roughly how far away you are."
      submitLabel="Continue"
      initial={
        draft.latitude !== null && draft.longitude !== null
          ? {
              latitude: draft.latitude,
              longitude: draft.longitude,
              name: draft.placeName,
              country: null,
              countryCode: null,
            }
          : null
      }
      onSubmit={(place) => {
        // A place the geocoder couldn't name a country for is let through
        // rather than turning someone away on a guess.
        if (place.countryCode && !isInBetaRegion(place.countryCode)) {
          router.push({
            pathname: '/onboarding/unavailable',
            params: { country: place.country ?? '', countryCode: place.countryCode },
          });
          return;
        }
        update({ latitude: place.latitude, longitude: place.longitude, placeName: place.name });
        router.push('/onboarding/preferences');
      }}
    />
  );
}
