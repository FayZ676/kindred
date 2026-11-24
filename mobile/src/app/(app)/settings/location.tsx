import { router } from 'expo-router';

import { LocationForm } from '@/components/location-form';
import { useUpdateOwnProfile } from '@/lib/own-profile';

// The stored location isn't shown back (only rounded coordinates are kept,
// with no place name), so the member simply sets a new one.
export default function EditLocationScreen() {
  const update = useUpdateOwnProfile();
  return (
    <LocationForm
      title="Moved?"
      subtitle="Set where you are now. Members only ever see how far away you are, rounded to the kilometre."
      submitLabel="Save"
      initial={null}
      onSubmit={async (place) => {
        await update({ location: `SRID=4326;POINT(${place.longitude} ${place.latitude})` });
        router.back();
      }}
    />
  );
}
