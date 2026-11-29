import { router } from 'expo-router';

import { PreferencesForm, type Preferences } from '@/components/preferences-form';
import { DEFAULT_RADIUS_KM } from '@/lib/distance';
import { useMember } from '@/lib/member';
import { stepRoutes } from '@/lib/onboarding';
import { ageOn, toDateString, useDraft } from '@/lib/onboarding-draft';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

// The last details step: who the member hopes to meet. Creates the profile.
export default function PreferencesScreen() {
  const { session } = useSession();
  const { refresh } = useMember();
  const { draft } = useDraft();
  const ownAge = draft.birthday ? ageOn(draft.birthday) : 30;

  async function createProfile(preferences: Preferences) {
    const { name, birthday, gender, latitude, longitude } = draft;
    // Reached only through the earlier steps; if the draft was lost (the app
    // restarted mid-way), start the details again.
    if (!session || !birthday || !gender || latitude === null || longitude === null) {
      router.replace(stepRoutes.details);
      return;
    }
    const { error } = await supabase.from('profiles').insert({
      id: session.user.id,
      name,
      birthday: toDateString(birthday),
      gender,
      location: `SRID=4326;POINT(${longitude} ${latitude})`,
      seeking_min_age: preferences.minAge,
      seeking_max_age: preferences.maxAge,
      seeking_max_distance_km: preferences.distanceKm,
    });
    if (error) throw error;
    await refresh();
    router.replace(stepRoutes.photos);
  }

  return (
    <PreferencesForm
      title="Who you hope to meet"
      subtitle="Only you see these. You can change them any time."
      submitLabel="Continue"
      // Suggested from the member's own age; they confirm or change it.
      initial={{ minAge: Math.max(18, ownAge - 5), maxAge: ownAge + 5, distanceKm: DEFAULT_RADIUS_KM }}
      onSubmit={createProfile}
    />
  );
}
