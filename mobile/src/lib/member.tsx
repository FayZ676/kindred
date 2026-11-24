// The signed-in member's own profile, as far as onboarding and the app shell
// need it. Loaded whenever the session's user changes; screens call
// `refresh()` after changing the profile so guards re-evaluate.
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';

import type { Tables } from '@/lib/database.types';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export type OwnProfile = Pick<
  Tables<'profiles'>,
  | 'id'
  | 'name'
  | 'birthday'
  | 'about'
  | 'profile_photo_path'
  | 'photo_paths'
  | 'is_active'
  | 'seeking_min_age'
  | 'seeking_max_age'
  | 'seeking_max_distance_km'
>;

const OWN_PROFILE_COLUMNS =
  'id, name, birthday, about, profile_photo_path, photo_paths, is_active, seeking_min_age, seeking_max_age, seeking_max_distance_km';

type MemberState = {
  profile: OwnProfile | null;
  answerCount: number;
  isLoading: boolean;
  error: string | null;
};

type MemberContextValue = MemberState & { refresh: () => Promise<void> };

const MemberContext = createContext<MemberContextValue>({
  profile: null,
  answerCount: 0,
  isLoading: true,
  error: null,
  refresh: async () => {},
});

type Loaded = { userId: string; profile: OwnProfile | null; answerCount: number; error: string | null };

async function loadMember(userId: string): Promise<Loaded> {
  const [profile, answers] = await Promise.all([
    supabase
      .from('profiles')
      .select(OWN_PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('profile_answers')
      .select('question_id', { count: 'exact', head: true })
      .eq('profile_id', userId),
  ]);
  const error = profile.error ?? answers.error;
  return { userId, profile: profile.data, answerCount: answers.count ?? 0, error: error?.message ?? null };
}

export function MemberProvider({ children }: PropsWithChildren) {
  const { session, isLoading: sessionLoading } = useSession();
  const userId = session?.user.id;
  // Tagged with the user it was loaded for, so a stale load never shows
  // for a different member and loading is simply "not loaded for this user".
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    loadMember(userId).then((next) => {
      if (current) setLoaded(next);
    });
    return () => {
      current = false;
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    if (userId) setLoaded(await loadMember(userId));
  }, [userId]);

  const mine = loaded && loaded.userId === userId ? loaded : null;
  const value: MemberContextValue = {
    profile: mine?.profile ?? null,
    answerCount: mine?.answerCount ?? 0,
    error: mine?.error ?? null,
    isLoading: sessionLoading || (!!userId && !mine),
    refresh,
  };

  return <MemberContext value={value}>{children}</MemberContext>;
}

export function useMember() {
  return use(MemberContext);
}
