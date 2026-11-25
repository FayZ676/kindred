import { useMemo } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';

import { NameAndAge } from '@/components/match-card';
import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { formatWhen, useBlockedMembers, useUnblock } from '@/lib/connections';
import { useSignedUrls } from '@/lib/photos';

// Everyone the member has blocked (including by reporting), with name, age,
// photo and when, so they can be sure who they're unblocking.
export default function BlockedMembersScreen() {
  const { data, error, isPending, refetch } = useBlockedMembers();
  const unblock = useUnblock();
  const members = useMemo(() => data ?? [], [data]);
  const urls = useSignedUrls(members.flatMap((m) => (m.profile_photo ? [m.profile_photo] : [])));

  function confirmUnblock(memberId: string, name: string) {
    Alert.alert(
      `Unblock ${name}?`,
      `You'll be able to see each other again, and any conversation you had reopens. ${name} isn't told.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unblock',
          onPress: () =>
            unblock.mutate(memberId, { onError: (e) => Alert.alert("Couldn't unblock", e.message) }),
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
        <ThemedText type="smallBold">Couldn&apos;t load blocked members</ThemedText>
        <Button variant="plain" title="Try again" onPress={() => refetch()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={members}
        keyExtractor={(m) => m.member_id}
        contentContainerStyle={[styles.list, members.length === 0 && styles.emptyList]}
        contentInsetAdjustmentBehavior="automatic"
        renderItem={({ item: m }) => (
          <View style={styles.row}>
            <ProfilePhoto
              path={m.profile_photo}
              url={m.profile_photo ? urls[m.profile_photo] : undefined}
              style={styles.photo}
              accessibilityLabel={`Photo of ${m.name}`}
            />
            <View style={styles.text}>
              <NameAndAge name={m.name} age={m.age} size={20} />
              <ThemedText type="small" themeColor="textSecondary">
                Blocked {formatWhen(m.blocked_at)}
              </ThemedText>
            </View>
            <Button
              variant="plain"
              title="Unblock"
              onPress={() => confirmUnblock(m.member_id, m.name)}
              disabled={unblock.isPending}
            />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="smallBold">No one is blocked</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
              People you block or report appear here, in case you want to unblock them later.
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
