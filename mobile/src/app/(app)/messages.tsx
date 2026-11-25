import { Link } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatWhen, useConnections, type Connection } from '@/lib/connections';
import { useSignedUrls } from '@/lib/photos';

// Conversations, open and ended, most recent first.
export default function MessagesScreen() {
  const { data, error, isPending, isRefetching, refetch } = useConnections();
  const conversations = useMemo(
    () => data?.filter((c) => c.status === 'accepted' || c.status === 'parted') ?? [],
    [data],
  );
  const urls = useSignedUrls(conversations.flatMap((c) => (c.member_photo ? [c.member_photo] : [])));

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
        <ThemedText type="smallBold">Couldn&apos;t load your messages</ThemedText>
        <Button variant="plain" title="Try again" onPress={() => refetch()} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={(c) => c.connection_id}
        renderItem={({ item }) => (
          <ConversationRow
            conversation={item}
            photoUrl={item.member_photo ? urls[item.member_photo] : undefined}
          />
        )}
        contentContainerStyle={[styles.list, conversations.length === 0 && styles.emptyList]}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="smallBold">No conversations yet</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
              When someone accepts your request, or you accept theirs, your conversation appears here.
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

function ConversationRow({ conversation: c, photoUrl }: { conversation: Connection; photoUrl?: string }) {
  const theme = useTheme();
  const preview = c.blocked_by_me
    ? `You blocked ${c.member_name}`
    : c.status === 'parted'
      ? c.parted_by_me
        ? 'You parted ways'
        : `${c.member_name} parted ways`
      : c.last_message
        ? `${c.last_message_mine ? 'You: ' : ''}${c.last_message}`
        : 'Say hello';
  const unread = c.unread > 0;

  return (
    <Link href={{ pathname: '/chat/[id]', params: { id: c.connection_id } }} asChild>
      <Pressable
        accessibilityLabel={`${c.member_name}. ${preview}${unread ? `. ${c.unread} unread` : ''}`}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
        <ProfilePhoto
          path={c.member_photo}
          url={photoUrl}
          style={styles.photo}
          accessibilityLabel={`Photo of ${c.member_name}`}
        />
        <View style={styles.rowText}>
          <View style={styles.rowTop}>
            <ThemedText style={styles.name} numberOfLines={1}>
              {c.member_name}
            </ThemedText>
            {c.last_message_at && (
              <ThemedText type="small" themeColor="textSecondary">
                {formatWhen(c.last_message_at)}
              </ThemedText>
            )}
          </View>
          <View style={styles.rowTop}>
            <ThemedText
              type="small"
              themeColor={unread ? 'text' : 'textSecondary'}
              style={[styles.preview, unread && styles.unreadPreview]}
              numberOfLines={1}>
              {preview}
            </ThemedText>
            {unread && (
              <View style={[styles.badge, { backgroundColor: theme.text }]}>
                <ThemedText type="smallBold" style={{ color: theme.background }}>
                  {c.unread}
                </ThemedText>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    </Link>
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
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  name: {
    flex: 1,
    fontFamily: Fonts.serif,
    fontWeight: 700,
    fontSize: 18,
  },
  preview: {
    flex: 1,
  },
  unreadPreview: {
    fontWeight: 700,
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
