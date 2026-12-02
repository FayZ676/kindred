import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, type SheetAction } from '@/components/action-sheet';
import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { useVoiceRecorder, VoiceMessagePlayer, VoiceRecorderBar } from '@/components/voice-message';
import { MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  markRead,
  useBlock,
  useConnection,
  useConversationStarters,
  useMessages,
  useSendMessage,
  useSendVoiceMessage,
  useUnblock,
  type Connection,
  type Message,
} from '@/lib/connections';
import { usePhotoSources } from '@/lib/photos';
import { setOpenConversation } from '@/lib/push';
import { useSession } from '@/lib/session';

const STARTERS_SHOWN = 5;

// Types an action as a SheetAction, so its icon is checked as an SF Symbol.
const action = (a: SheetAction) => a;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: connection, isPending } = useConnection(id);

  if (isPending) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }
  // Gone from the inbox: declined, blocked, or never theirs.
  if (!connection || connection.status === 'pending') {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText type="smallBold">This conversation isn&apos;t available</ThemedText>
      </ThemedView>
    );
  }
  return <Conversation connection={connection} />;
}

function Conversation({ connection }: { connection: Connection }) {
  const theme = useTheme();
  const headerHeight = useHeaderHeight();
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id;
  const { data: messages = [] } = useMessages(connection.connection_id);
  const [menuOpen, setMenuOpen] = useState(false);
  const block = useBlock();
  const unblock = useUnblock();
  const name = connection.member_name;
  const blocked = connection.blocked_by_me;
  const open = connection.status === 'accepted' && !blocked;
  const photos = usePhotoSources(connection.member_photo ? [connection.member_photo] : [], 'thumbnail');

  // Read up to now on opening, and again whenever their message arrives.
  const lastFromThem = messages.findLast((m) => m.sender_id !== userId)?.id;
  useEffect(() => {
    markRead(queryClient, connection.connection_id);
  }, [queryClient, connection.connection_id, lastFromThem]);

  // While this conversation is on screen, its notifications stay quiet.
  useFocusEffect(
    useCallback(() => {
      setOpenConversation(connection.connection_id);
      return () => setOpenConversation(null);
    }, [connection.connection_id]),
  );

  const newestFirst = useMemo(() => [...messages].reverse(), [messages]);

  function viewProfile() {
    router.push({
      pathname: '/profile/[id]',
      params: { id: connection.member_id },
    });
  }

  function report(message?: Message) {
    router.push({
      pathname: '/report/[id]',
      params: {
        id: connection.member_id,
        name,
        ...(message ? { messageId: message.id } : {}),
      },
    });
  }

  function confirmBlock() {
    Alert.alert(
      `Block ${name}?`,
      `${name} won't see you or be able to message you, and this conversation disappears for them. You'll keep it, and can unblock any time. ${name} isn't told.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () =>
            block.mutate(connection.member_id, {
              onError: (e) => Alert.alert("Couldn't block", e.message),
            }),
        },
      ],
    );
  }

  function confirmUnblock() {
    Alert.alert(
      `Unblock ${name}?`,
      `You'll be able to see each other again, and this conversation reopens. ${name} isn't told.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unblock',
          onPress: () =>
            unblock.mutate(connection.member_id, {
              onError: (e) => Alert.alert("Couldn't unblock", e.message),
            }),
        },
      ],
    );
  }

  // While blocked, their profile is hidden and there's nothing to part from.
  const actions: SheetAction[] = [
    ...(blocked
      ? []
      : [action({ label: `View ${name}'s profile`, icon: 'person.crop.circle', onPress: viewProfile })]),
    ...(open
      ? [
          action({
            label: 'Part ways',
            icon: 'hand.wave',
            onPress: () =>
              router.push({
                pathname: '/part-ways/[id]',
                params: { id: connection.connection_id, name },
              }),
          }),
        ]
      : []),
    action({
      label: `Report ${name}`,
      icon: 'exclamationmark.bubble',
      onPress: () => report(),
      destructive: true,
    }),
    blocked
      ? action({ label: `Unblock ${name}`, icon: 'hand.raised.slash', onPress: confirmUnblock })
      : action({ label: `Block ${name}`, icon: 'hand.raised', onPress: confirmBlock, destructive: true }),
  ];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              onPress={viewProfile}
              disabled={blocked}
              accessibilityLabel={blocked ? `Photo of ${name}` : `View ${name}'s profile`}>
              <ProfilePhoto
                source={connection.member_photo ? photos[connection.member_photo] : undefined}
                style={styles.headerPhoto}
                accessibilityLabel={`Photo of ${name}`}
              />
            </Pressable>
          ),
          // iOS: the system pull-down menu, straight from the button. Android
          // has no equivalent, so it opens the action sheet instead.
          unstable_headerRightItems: () => [
            {
              type: 'menu',
              label: 'More options',
              icon: { type: 'sfSymbol', name: 'ellipsis' },
              menu: {
                items: actions.map((action) => ({
                  type: 'action',
                  label: action.label,
                  icon: action.icon ? { type: 'sfSymbol', name: action.icon } : undefined,
                  destructive: action.destructive,
                  onPress: action.onPress,
                })),
              },
            },
          ],
          headerRight: () => (
            <Pressable onPress={() => setMenuOpen(true)} accessibilityLabel="More options" hitSlop={12}>
              <SymbolView
                name={{
                  ios: 'ellipsis',
                  android: 'more_horiz',
                  web: 'more_horiz',
                }}
                tintColor={theme.text}
                size={24}
              />
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={headerHeight}>
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.messages}
          keyboardDismissMode="interactive"
          renderItem={({ item, index }) => (
            <MessageText
              message={item}
              mine={item.sender_id === userId}
              // The list is newest first, so the message above is the next one.
              after={newestFirst[index + 1]}
              onLongPress={() =>
                Alert.alert('Report this message?', `Reporting also blocks ${name}.`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Report',
                    style: 'destructive',
                    onPress: () => report(item),
                  },
                ])
              }
            />
          )}
          ListEmptyComponent={
            open ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                You&apos;re connected with {name}. Say hello, or tap the light bulb for a question to start
                with.
              </ThemedText>
            ) : undefined
          }
        />
        <SafeAreaView edges={['bottom']}>
          {blocked ? (
            <BlockedBanner name={name} onUnblock={confirmUnblock} unblocking={unblock.isPending} />
          ) : open ? (
            <Composer connectionId={connection.connection_id} />
          ) : (
            <PartingNote connection={connection} />
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
      <ActionSheet visible={menuOpen} actions={actions} onClose={() => setMenuOpen(false)} />
    </ThemedView>
  );
}

// A message bubble: the member's own filled on the right, the other
// member's soft on the left. Messages in a row from the same sender sit close
// together; a change of sender gets more room.
function MessageText({
  message,
  mine,
  after,
  onLongPress,
}: {
  message: Message;
  mine: boolean;
  // The message shown just above this one, if any.
  after: Message | undefined;
  onLongPress: () => void;
}) {
  const theme = useTheme();
  const gap = !after ? 0 : after.sender_id === message.sender_id ? Spacing.one : Spacing.three;
  return (
    <View style={{ paddingTop: gap }}>
      <Pressable
        onLongPress={mine ? undefined : onLongPress}
        accessibilityHint={mine ? undefined : 'Long press to report'}
        style={[
          styles.bubble,
          mine
            ? [styles.mine, { backgroundColor: theme.text }]
            : [styles.theirs, { backgroundColor: theme.backgroundElement }],
        ]}>
        {message.audio_path ? (
          <VoiceMessagePlayer
            path={message.audio_path}
            durationMs={message.audio_duration_ms ?? 0}
            color={mine ? theme.background : theme.text}
          />
        ) : (
          <ThemedText selectable style={[styles.messageText, mine && { color: theme.background }]}>
            {message.body}
          </ThemedText>
        )}
      </Pressable>
    </View>
  );
}

function Composer({ connectionId }: { connectionId: string }) {
  const theme = useTheme();
  const send = useSendMessage(connectionId);
  const sendVoice = useSendVoiceMessage(connectionId);
  const voice = useVoiceRecorder();
  const { data: allStarters } = useConversationStarters();
  const [text, setText] = useState('');
  const [starters, setStarters] = useState<{ id: string; prompt: string }[] | null>(null);
  const startersOpen = starters !== null;

  function toggleStarters() {
    // A fresh handful each time the panel opens.
    setStarters(startersOpen ? null : shuffle(allStarters ?? []).slice(0, STARTERS_SHOWN));
  }

  const body = text.trim();

  function submit() {
    if (!body || send.isPending) return;
    send.mutate(body, {
      onSuccess: () => setText(''),
      onError: (e) => Alert.alert("Couldn't send", e.message),
    });
  }

  async function sendRecording() {
    if (sendVoice.isPending) return;
    const recording = await voice.finish();
    if (!recording) return;
    // On failure the recording stays, so Send can try again.
    sendVoice.mutate(recording, {
      onSuccess: () => voice.reset(recording),
      onError: (e) => Alert.alert("Couldn't send", e.message),
    });
  }

  const border = { borderColor: theme.backgroundSelected };

  if (voice.phase !== 'idle') {
    return (
      <View style={styles.composer}>
        <VoiceRecorderBar
          phase={voice.phase}
          elapsedMs={voice.elapsedMs}
          sending={sendVoice.isPending}
          onDiscard={voice.discard}
          onSend={sendRecording}
        />
      </View>
    );
  }

  return (
    <View style={styles.composer}>
      {starters && starters.length > 0 && (
        <View style={[styles.starters, border]}>
          {starters.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              onPress={() => {
                setText(s.prompt);
                setStarters(null);
              }}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <ThemedText style={styles.starter}>{s.prompt}</ThemedText>
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.inputRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={startersOpen ? 'Hide conversation starters' : 'Show conversation starters'}
          onPress={toggleStarters}
          style={[styles.bulb, border]}>
          <SymbolView
            name={{
              ios: startersOpen ? 'lightbulb.fill' : 'lightbulb',
              android: 'lightbulb',
              web: 'lightbulb',
            }}
            tintColor={theme.text}
            size={22}
          />
        </Pressable>
        <View style={[styles.inputBox, border]}>
          <TextInput
            accessibilityLabel="Message"
            placeholder="Send a message"
            placeholderTextColor={theme.textSecondary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={4000}
            style={[styles.input, { color: theme.text }]}
          />
          {body || send.isPending ? (
            <Pressable accessibilityRole="button" onPress={submit} disabled={send.isPending} hitSlop={8}>
              <ThemedText type="smallBold">{send.isPending ? 'Sending…' : 'Send'}</ThemedText>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Record a voice message"
              onPress={() => {
                setStarters(null);
                void voice.start();
              }}
              hitSlop={8}>
              <SymbolView name={{ ios: 'mic', android: 'mic', web: 'mic' }} tintColor={theme.text} size={22} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// In place of the message box, as Messenger does it: the member keeps the
// conversation and can unblock from here.
function BlockedBanner({
  name,
  onUnblock,
  unblocking,
}: {
  name: string;
  onUnblock: () => void;
  unblocking: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.parting, { borderColor: theme.backgroundSelected }]}>
      <ThemedText type="smallBold">You blocked {name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        You can&apos;t message each other, and {name} can&apos;t see you or this conversation.
      </ThemedText>
      <Button variant="plain" title="Unblock" onPress={onUnblock} loading={unblocking} />
    </View>
  );
}

function PartingNote({ connection }: { connection: Connection }) {
  const theme = useTheme();
  return (
    <View style={[styles.parting, { borderColor: theme.backgroundSelected }]}>
      <ThemedText type="smallBold">
        {connection.parted_by_me ? 'You parted ways' : `${connection.member_name} parted ways`}
      </ThemedText>
      {connection.parting_note && (
        <ThemedText style={styles.partingNote}>{connection.parting_note}</ThemedText>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        This conversation has ended. You can still read it.
      </ThemedText>
    </View>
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
    padding: Spacing.four,
  },
  headerPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  messages: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  hint: {
    textAlign: 'center',
    // The list is inverted, so flip the hint back upright.
    transform: [{ scaleY: -1 }],
  },
  // Averia sits low in its line on iOS, so even padding looks top-heavy;
  // 2pt more below than above centres the text by eye.
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two - 2,
    paddingBottom: Spacing.two + 2,
    borderRadius: 20,
  },
  theirs: {
    alignSelf: 'flex-start',
  },
  mine: {
    alignSelf: 'flex-end',
  },
  messageText: {
    fontFamily: Type.regular,
    fontSize: 17,
    lineHeight: 23,
  },
  composer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
  },
  starters: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  starter: {
    fontFamily: Type.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  bulb: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingVertical: Spacing.two,
    fontFamily: Type.regular,
    fontSize: 16,
  },
  parting: {
    margin: Spacing.three,
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  partingNote: {
    fontFamily: Type.italic,
    fontSize: 17,
    lineHeight: 24,
  },
});
