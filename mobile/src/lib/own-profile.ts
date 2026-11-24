// Saving changes to the member's own profile from settings.
import { useQueryClient } from '@tanstack/react-query';

import type { TablesUpdate } from '@/lib/database.types';
import { useMember } from '@/lib/member';
import { matchesKey, profileKey } from '@/lib/profiles';
import { supabase } from '@/lib/supabase';

// Returns a function that updates the profile, then refreshes everything that
// shows it: the member state, their own card, and matches (preferences and
// location change who they match).
export function useUpdateOwnProfile() {
  const { profile, refresh } = useMember();
  const queryClient = useQueryClient();

  return async (changes: TablesUpdate<'profiles'>) => {
    if (!profile) throw new Error('No profile to update');
    const { error } = await supabase.from('profiles').update(changes).eq('id', profile.id);
    if (error) throw error;
    await refresh();
    queryClient.invalidateQueries({ queryKey: profileKey(profile.id) });
    queryClient.invalidateQueries({ queryKey: matchesKey });
  };
}

// For edits the forms save themselves (photos, answers), which already
// refresh the member state: refresh the member's own card.
export function useOwnProfileChanged() {
  const { profile } = useMember();
  const queryClient = useQueryClient();
  return () => {
    if (profile) queryClient.invalidateQueries({ queryKey: profileKey(profile.id) });
  };
}
