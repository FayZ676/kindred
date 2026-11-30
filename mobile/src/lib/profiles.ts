// Other members as the app shows them: profile cards from get_matches and
// get_profile, and asking a match to connect.
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { Database, Enums } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type RawCard = Database['public']['CompositeTypes']['profile_card'];

export type Answer = {
  question_id: string;
  category: Enums<'question_category'>;
  prompt: string;
  answer: string;
};

export type ProfileCard = {
  id: string;
  name: string;
  age: number;
  about: string;
  profilePhoto: string | null;
  photos: string[];
  distanceKm: number | null;
  answers: Answer[];
};

// Postgres composite fields all come back nullable; a hidden profile comes
// back as a card of nulls.
function toCard(raw: RawCard | null): ProfileCard | null {
  if (!raw?.id) return null;
  return {
    id: raw.id,
    name: raw.name ?? '',
    age: raw.age ?? 0,
    about: raw.about ?? '',
    profilePhoto: raw.profile_photo,
    photos: raw.photos ?? [],
    distanceKm: raw.distance_km,
    answers: (raw.answers as Answer[] | null) ?? [],
  };
}

const PAGE_SIZE = 20;

export const matchesKey = ['matches'] as const;
export const profileKey = (id: string) => ['profile', id] as const;
export const connectionWithKey = (id: string) => ['connection-with', id] as const;

// The member's matches, nearest first, a page at a time.
export function useMatches() {
  return useInfiniteQuery({
    queryKey: matchesKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('get_matches').range(pageParam, pageParam + PAGE_SIZE - 1);
      if (error) throw error;
      return data.map(toCard).filter((card): card is ProfileCard => card !== null);
    },
    getNextPageParam: (lastPage, pages) =>
      lastPage.length < PAGE_SIZE ? undefined : pages.length * PAGE_SIZE,
  });
}

// One member's card, or null if the signed-in member may not see it.
export function useProfile(id: string) {
  return useQuery({
    queryKey: profileKey(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_profile', { profile_id: id });
      if (error) throw error;
      return toCard(data);
    },
  });
}

// The connection between the signed-in member and `id`, if there is one.
// Row-level security already limits connections to the member's own.
export function useConnectionWith(id: string) {
  return useQuery({
    queryKey: connectionWithKey(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('connections')
        .select('id, status')
        .or(`requester_id.eq.${id},recipient_id.eq.${id}`)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useRequestConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (recipientId: string) => {
      const { data, error } = await supabase.rpc('request_connection', { recipient_id: recipientId });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, recipientId) => {
      // Drop the card from the cached matches now, so it is gone the moment
      // the member is back on the matches page; the refetch confirms it.
      queryClient.setQueryData<InfiniteData<ProfileCard[], number>>(matchesKey, (matches) =>
        matches && {
          ...matches,
          pages: matches.pages.map((page) => page.filter((card) => card.id !== recipientId)),
        },
      );
      queryClient.invalidateQueries({ queryKey: matchesKey });
      queryClient.invalidateQueries({ queryKey: connectionWithKey(recipientId) });
    },
  });
}
