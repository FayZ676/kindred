import { Link, Stack, type Href } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useInboxBadges, useLiveUpdates } from '@/lib/connections';
import { useDevStartRoute } from '@/lib/dev-shortcuts';
import { useBadgeCount, useNotificationTaps, usePushRegistration } from '@/lib/push';
import { useSession } from '@/lib/session';

export default function AppLayout() {
  const theme = useTheme();
  const userId = useSession().session?.user.id;
  const { unread } = useInboxBadges();
  useLiveUpdates();
  usePushRegistration(userId);
  useNotificationTaps();
  useBadgeCount(unread);
  useDevStartRoute();

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerTitleStyle: { fontFamily: Type.bold },
        headerBackButtonDisplayMode: 'minimal',
        headerTitle: '',
      }}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => <ThemedText style={styles.wordmark}>Kindred</ThemedText>,
          headerTitleAlign: 'center',
          headerLeft: () => <ProfileIcon />,
          headerRight: () => <InboxIcons />,
          // iOS 26 sits header buttons on a shared glass pill; show them plain,
          // as in the mockups.
          unstable_headerLeftItems: () => [
            { type: 'custom', element: <ProfileIcon />, hidesSharedBackground: true },
          ],
          unstable_headerRightItems: () => [
            { type: 'custom', element: <InboxIcons />, hidesSharedBackground: true },
          ],
        }}
      />
      <Stack.Screen name="requests" options={{ headerTitle: 'Requests' }} />
      <Stack.Screen name="messages" options={{ headerTitle: 'Messages' }} />
      <Stack.Screen name="me" options={{ headerTitle: 'You' }} />
    </Stack>
  );
}

function ProfileIcon() {
  return (
    <HeaderIcon
      href="/me"
      label="Your profile and settings"
      icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
    />
  );
}

function InboxIcons() {
  const { requests, unread } = useInboxBadges();
  return (
    <View style={styles.icons}>
      <HeaderIcon
        href="/requests"
        label={requests ? `Requests, ${requests} waiting` : 'Requests'}
        icon={{ ios: 'person.2', android: 'group', web: 'group' }}
        dot={requests > 0}
      />
      <HeaderIcon
        href="/messages"
        label={unread ? `Messages, ${unread} unread` : 'Messages'}
        icon={{ ios: 'bubble.left', android: 'chat_bubble', web: 'chat_bubble' }}
        dot={unread > 0}
      />
    </View>
  );
}

type HeaderIconProps = { href: Href; label: string; icon: SymbolViewProps['name']; dot?: boolean };

// A header icon link, with a dot when something is waiting (as in the mockups).
function HeaderIcon({ href, label, icon, dot = false }: HeaderIconProps) {
  const theme = useTheme();
  return (
    <Link href={href} asChild>
      <Pressable accessibilityLabel={label} hitSlop={8}>
        <SymbolView name={icon} tintColor={theme.text} size={26} />
        {dot && <View style={[styles.dot, { borderColor: theme.background }]} />}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  wordmark: {
    fontFamily: Type.bold,
    fontSize: 24,
    lineHeight: 30,
  },
  icons: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: '#22C55E',
  },
});
