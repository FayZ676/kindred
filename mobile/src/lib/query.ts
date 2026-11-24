// One query cache for the app. Queries refetch when the app returns to the
// foreground, and the cache is dropped on sign-out so the next member never
// sees the last one's data.
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

AppState.addEventListener('change', (state) => {
  focusManager.setFocused(state === 'active');
});

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') queryClient.clear();
});
