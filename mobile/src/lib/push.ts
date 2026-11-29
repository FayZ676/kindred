// Push notifications on the device side. The database sends them (see
// supabase/schemas/13_push.sql); the app's part is to register the device,
// decide what to show while the app is open, open the right screen when one
// is tapped, and keep the app badge in step with unread messages.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { devSkipPush } from '@/lib/dev-shortcuts';
import { supabase } from '@/lib/supabase';

// Must match the channelId the database sends (notify_member in 13_push.sql).
const ANDROID_CHANNEL = 'default';

type PushData = { type?: string; connection_id?: string };

// The conversation on screen right now, if any: its messages already appear
// live, so a banner for them would only repeat what the member is reading.
let openConversation: string | null = null;

export function setOpenConversation(connectionId: string | null) {
  openConversation = connectionId;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as PushData;
    const alreadyShown = data.type === 'message' && data.connection_id === openConversation;
    return {
      shouldShowBanner: !alreadyShown,
      shouldShowList: !alreadyShown,
      shouldPlaySound: !alreadyShown,
      shouldSetBadge: true,
    };
  },
});

// The token this device registered under the signed-in member, so sign-out
// can remove it.
let registeredToken: string | null = null;

// Asks for permission (once) and registers this device with Supabase.
// Quietly does nothing where push isn't possible: permission denied, no EAS
// project configured yet, or Expo Go on Android.
async function registerForPush() {
  if ((Platform.OS !== 'ios' && Platform.OS !== 'android') || devSkipPush) return;

  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: 'Messages and requests',
      importance: AndroidImportance.HIGH,
    });
  }

  let permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted && permissions.canAskAgain) {
    permissions = await Notifications.requestPermissionsAsync();
  }
  const allowed =
    permissions.granted || permissions.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  if (!allowed) return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn('Push notifications are off: no EAS project ID. Run `npx eas-cli@latest init` in mobile/.');
    return;
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_push_token', { token, platform: Platform.OS });
  if (error) throw error;
  registeredToken = token;
}

// Register on entering the app. Runs on every launch, which also picks up a
// token the platform has rotated since last time.
export function usePushRegistration(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    registerForPush().catch((e) => console.warn('Registering for push failed:', e));
  }, [userId]);
}

// Sign out, first unhooking this device so the next person to use it doesn't
// get the previous member's notifications.
export async function signOut() {
  if (registeredToken) {
    await supabase.from('push_tokens').delete().eq('token', registeredToken);
    registeredToken = null;
  }
  await Notifications.setBadgeCountAsync(0).catch(() => {});
  await supabase.auth.signOut();
}

function openFromNotification(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as PushData;
  if (data.type === 'connection_pending') {
    router.push('/requests');
  } else if (data.connection_id) {
    // New message, accepted request, or parting ways: all live in the chat.
    router.push({ pathname: '/chat/[id]', params: { id: data.connection_id } });
  }
}

// Opens the right screen when a notification is tapped, including the one
// that launched the app. Mount inside the signed-in app, where those routes exist.
export function useNotificationTaps() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (mounted && response) {
        openFromNotification(response);
        Notifications.clearLastNotificationResponseAsync();
      }
    });
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      openFromNotification(response);
      Notifications.clearLastNotificationResponseAsync();
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
}

// Keeps the app icon badge equal to the member's unread messages.
export function useBadgeCount(unread: number) {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.setBadgeCountAsync(unread).catch(() => {});
  }, [unread]);
}
