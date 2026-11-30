// The signed-in member's own profile and membership, as far as onboarding and
// the app shell need them. Loaded whenever the session's user changes and when
// the app returns to the foreground (a trial may have ended meanwhile);
// screens call `refresh()` after changing either so guards re-evaluate.
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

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

export type Membership = Pick<Tables<'memberships'>, 'expires_at' | 'is_trial' | 'will_renew'>;

const OWN_PROFILE_COLUMNS =
  'id, name, birthday, about, profile_photo_path, photo_paths, is_active, seeking_min_age, seeking_max_age, seeking_max_distance_km';

type MemberState = {
  profile: OwnProfile | null;
  answerCount: number;
  // The member's subscription or trial, even once it has lapsed; isMember
  // says whether it is current. Matching and messaging need it (see
  // supabase/schemas/03a_membership.sql).
  membership: Membership | null;
  isMember: boolean;
  isLoading: boolean;
  error: string | null;
};

type MemberContextValue = MemberState & { refresh: () => Promise<void> };

const MemberContext = createContext<MemberContextValue>({
  profile: null,
  answerCount: 0,
  membership: null,
  isMember: false,
  isLoading: true,
  error: null,
  refresh: async () => {},
});

type Loaded = {
  userId: string;
  profile: OwnProfile | null;
  answerCount: number;
  membership: Membership | null;
  error: string | null;
};

async function loadMember(userId: string): Promise<Loaded> {
  const [profile, answers, membership] = await Promise.all([
    supabase
      .from('profiles')
      .select(OWN_PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('profile_answers')
      .select('question_id', { count: 'exact', head: true })
      .eq('profile_id', userId),
    supabase.from('memberships').select('expires_at, is_trial, will_renew').eq('member_id', userId).maybeSingle(),
  ]);
  const error = profile.error ?? answers.error ?? membership.error;
  return {
    userId,
    profile: profile.data,
    answerCount: answers.count ?? 0,
    membership: membership.data,
    error: error?.message ?? null,
  };
}

// Mirrors is_member() on the server: no end date, or an end still to come.
function isCurrent(membership: Membership | null) {
  return !!membership && (membership.expires_at === null || new Date(membership.expires_at) > new Date());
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

  useEffect(() => {
    if (!userId) return;
    // A failed reload here keeps what was loaded, rather than swapping the
    // app for the load error over a moment offline.
    const listener = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      const next = await loadMember(userId);
      if (!next.error) setLoaded(next);
    });
    return () => listener.remove();
  }, [userId]);

  const mine = loaded && loaded.userId === userId ? loaded : null;
  const value: MemberContextValue = {
    profile: mine?.profile ?? null,
    answerCount: mine?.answerCount ?? 0,
    membership: mine?.membership ?? null,
    isMember: isCurrent(mine?.membership ?? null),
    error: mine?.error ?? null,
    isLoading: sessionLoading || (!!userId && !mine),
    refresh,
  };

  return <MemberContext value={value}>{children}</MemberContext>;
}

export function useMember() {
  return use(MemberContext);
}
