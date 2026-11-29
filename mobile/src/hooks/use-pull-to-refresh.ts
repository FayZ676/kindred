import { useState } from 'react';

// Pull-to-refresh state for a list. The spinner shows only while a refresh
// the member pulled for is running, not during the background refetches
// (returning to a screen, the app coming to the foreground, live updates),
// which would otherwise leave it spinning above content that's already there.
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = () => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  };

  return { refreshing, onRefresh };
}
