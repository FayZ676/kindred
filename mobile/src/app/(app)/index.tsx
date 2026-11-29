import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { MatchCard } from '@/components/match-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useMember } from '@/lib/member';
import { useSignedUrls } from '@/lib/photos';
import { useMatches } from '@/lib/profiles';

// The member's matches, nearest first. Tapping one opens their profile.
export default function MatchesScreen() {
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMatches();
  const pull = usePullToRefresh(refetch);

  const paused = useMember().profile?.is_active === false;
  const cards = useMemo(() => data?.pages.flat() ?? [], [data]);
  const urls = useSignedUrls(cards.flatMap((c) => (c.profilePhoto ? [c.profilePhoto] : [])));

  if (isPending) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (error && cards.length === 0) {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText type="smallBold">Couldn&apos;t load anyone to meet</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
          {error.message}
        </ThemedText>
        <Button variant="plain" title="Try again" onPress={() => refetch()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={cards}
        keyExtractor={(card) => card.id}
        renderItem={({ item }) => (
          <MatchCard card={item} photoUrl={item.profilePhoto ? urls[item.profilePhoto] : undefined} />
        )}
        contentContainerStyle={[styles.list, cards.length === 0 && styles.emptyList]}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} />}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={styles.footer} /> : undefined}
        ListEmptyComponent={paused ? <Paused /> : <NoMatches />}
      />
    </ThemedView>
  );
}

// Inactive members neither see matches nor appear in anyone's.
function Paused() {
  return (
    <View style={styles.empty}>
      <ThemedText type="smallBold">Your profile is paused</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
        While it&apos;s paused, you won&apos;t see anyone new and no one new will see you.
      </ThemedText>
      <Button variant="plain" title="Change in settings" onPress={() => router.push('/me')} />
    </View>
  );
}

function NoMatches() {
  return (
    <View style={styles.empty}>
      <ThemedText type="smallBold">No one new to meet yet</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
        Kindred is still small. New members join all the time, and you&apos;ll see them here when they
        fit what you&apos;re looking for. Widening your age range or distance can help.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  centeredText: {
    textAlign: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  footer: {
    marginVertical: Spacing.three,
  },
});
