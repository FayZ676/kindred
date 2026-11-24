import { router } from 'expo-router';

import { PreferencesForm } from '@/components/preferences-form';
import { useMember } from '@/lib/member';
import { useUpdateOwnProfile } from '@/lib/own-profile';

export default function EditPreferencesScreen() {
  const { profile } = useMember();
  const update = useUpdateOwnProfile();
  if (!profile) return null;

  return (
    <PreferencesForm
      title="Who you hope to meet"
      subtitle="Only you see these."
      submitLabel="Save"
      initial={{
        minAge: profile.seeking_min_age,
        maxAge: profile.seeking_max_age,
        distanceKm: profile.seeking_max_distance_km,
      }}
      onSubmit={async (p) => {
        await update({
          seeking_min_age: p.minAge,
          seeking_max_age: p.maxAge,
          seeking_max_distance_km: p.distanceKm,
        });
        router.back();
      }}
    />
  );
}
