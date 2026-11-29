import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useConnections, useRespondToRequest, type Connection } from '@/lib/connections';
import { useSignedUrls } from '@/lib/photos';

// Requests waiting on the member, and the ones they've sent.
export default function RequestsScreen() {
  const { data, error, isPending, refetch } = useConnections();
  const pull = usePullToRefresh(refetch);
  const respond = useRespondToRequest();

  const sections = useMemo(() => {
    const pending = data?.filter((c) => c.status === 'pending') ?? [];
    return [
      { title: 'Asking to connect with you', data: pending.filter((c) => c.is_incoming) },
      { title: 'Waiting to hear back', data: pending.filter((c) => !c.is_incoming) },
    ].filter((s) => s.data.length > 0);
  }, [data]);
  const urls = useSignedUrls(
    sections.flatMap((s) => s.data.flatMap((c) => (c.member_photo ? [c.member_photo] : []))),
  );

  function accept(c: Connection) {
    respond.mutate(
      { connectionId: c.connection_id, accept: true },
      {
        onSuccess: () => router.push({ pathname: '/chat/[id]', params: { id: c.connection_id } }),
        onError: (e) => Alert.alert("Couldn't accept", e.message),
      },
    );
  }

  function decline(c: Connection) {
    Alert.alert(
      `Decline ${c.member_name}'s request?`,
      `We won't notify ${c.member_name}, and you won't be suggested to each other again.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: () =>
            respond.mutate(
              { connectionId: c.connection_id, accept: false },
              { onError: (e) => Alert.alert("Couldn't decline", e.message) },
            ),
        },
      ],
    );
  }

  if (isPending) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (error) {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText type="smallBold">Couldn&apos;t load your requests</ThemedText>
        <Button variant="plain" title="Try again" onPress={() => refetch()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SectionList
        sections={sections}
        keyExtractor={(c) => c.connection_id}
        contentContainerStyle={[styles.list, sections.length === 0 && styles.emptyList]}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} />}
        renderSectionHeader={({ section }) => (
          <ThemedText type="small" themeColor="textSecondary" style={styles.sectionTitle}>
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item: c }) => (
          <View style={styles.row}>
            <Link href={{ pathname: '/profile/[id]', params: { id: c.member_id } }} asChild>
              <Pressable style={styles.person} accessibilityLabel={`View ${c.member_name}'s profile`}>
                <ProfilePhoto
                  path={c.member_photo}
                  url={c.member_photo ? urls[c.member_photo] : undefined}
                  style={styles.photo}
                  accessibilityLabel={`Photo of ${c.member_name}`}
                />
                <ThemedText style={styles.name}>
                  {c.member_name}, <ThemedText themeColor="textSecondary">{c.member_age}</ThemedText>
                </ThemedText>
              </Pressable>
            </Link>
            {c.is_incoming && (
              <View style={styles.actions}>
                <Button
                  variant="plain"
                  title="Decline"
                  onPress={() => decline(c)}
                  disabled={respond.isPending}
                  style={styles.action}
                />
                <Button
                  title="Accept"
                  onPress={() => accept(c)}
                  disabled={respond.isPending}
                  style={styles.action}
                />
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="smallBold">No requests</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
              When someone asks to connect with you, they&apos;ll appear here.
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  sectionTitle: {
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  row: {
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  name: {
    flex: 1,
    fontFamily: Type.bold,
    fontSize: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
});
