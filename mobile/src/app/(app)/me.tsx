import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { NameAndAge } from '@/components/match-card';
import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { SettingsRow, SettingsSection } from '@/components/ui/settings-row';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { formatRadius } from '@/lib/distance';
import { useMember, type Membership } from '@/lib/member';
import { ageOn } from '@/lib/onboarding-draft';
import { useSignedUrls } from '@/lib/photos';
import { matchesKey } from '@/lib/profiles';
import { manageSubscription, purchasesAvailable } from '@/lib/purchases';
import { signOut } from '@/lib/push';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

// Settings: the member's own profile, who they hope to meet, and their account.
export default function MeScreen() {
  const { session } = useSession();
  const { profile, membership, refresh } = useMember();
  const queryClient = useQueryClient();
  const [pausing, setPausing] = useState(false);
  const urls = useSignedUrls(profile?.profile_photo_path ? [profile.profile_photo_path] : []);

  if (!profile || !session) return null;

  const seeking = `${profile.seeking_min_age}–${profile.seeking_max_age} · ${formatRadius(profile.seeking_max_distance_km)}`;

  async function setVisible(visible: boolean) {
    setPausing(true);
    const { error } = await supabase.from('profiles').update({ is_active: visible }).eq('id', profile!.id);
    if (error) Alert.alert("Couldn't change that", error.message);
    await refresh();
    queryClient.invalidateQueries({ queryKey: matchesKey });
    setPausing(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Link href={{ pathname: '/profile/[id]', params: { id: profile.id } }} asChild>
        <Pressable style={styles.header} accessibilityLabel="See your profile as others see it">
          <ProfilePhoto
            path={profile.profile_photo_path}
            url={profile.profile_photo_path ? urls[profile.profile_photo_path] : undefined}
            style={styles.photo}
            accessibilityLabel="Your profile photo"
          />
          <View style={styles.headerText}>
            <NameAndAge name={profile.name} age={ageOn(new Date(`${profile.birthday}T00:00:00`))} size={26} />
            <ThemedText type="small" themeColor="textSecondary">
              See your profile as others do
            </ThemedText>
          </View>
        </Pressable>
      </Link>

      <SettingsSection title="Your profile">
        <SettingsRow label="Photos" href="/settings/photos" />
        <SettingsRow label="About you and your answers" href="/settings/answers" />
        <SettingsRow label="First name" value={profile.name} href="/settings/name" />
        <SettingsRow label="Location" href="/settings/location" />
      </SettingsSection>

      <SettingsSection title="Who you see">
        <SettingsRow label="Looking for" value={seeking} href="/settings/preferences" />
        <SettingsRow label="Blocked members" href="/settings/blocked" />
        <SettingsRow
          label="Show me to others"
          accessory={
            <Switch
              accessibilityLabel="Show me to others"
              value={profile.is_active}
              onValueChange={setVisible}
              disabled={pausing}
            />
          }
        />
      </SettingsSection>
      {!profile.is_active && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          Paused: no one new sees you. Your conversations carry on.
        </ThemedText>
      )}

      <SettingsSection title="Account">
        <SettingsRow label="Phone" value={`+${session.user.phone}`} />
        <SettingsRow label="Email" value={session.user.email} />
        <SettingsRow
          label="Membership"
          value={membershipStatus(membership)}
          onPress={purchasesAvailable ? manageMembership : undefined}
        />
        <SettingsRow label="Send feedback" href="/settings/feedback" />
        <SettingsRow label="Sign out" onPress={signOut} />
        <SettingsRow label="Delete account" href="/settings/delete-account" destructive />
      </SettingsSection>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        Kindred {Constants.expoConfig?.version}
      </ThemedText>
    </ScrollView>
  );
}

// "Free trial until 7 Dec", "Renews 30 Dec", "Ends 30 Dec".
function membershipStatus(membership: Membership | null) {
  if (!membership) return undefined;
  if (membership.expires_at === null) return 'Active';
  const date = new Date(membership.expires_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (membership.is_trial) return membership.will_renew ? `Free trial until ${date}` : `Trial ends ${date}`;
  return membership.will_renew ? `Renews ${date}` : `Ends ${date}`;
}

// The store's own page, where members change plan or cancel. Changes come
// back through RevenueCat's webhook, and show here on the next foreground.
async function manageMembership() {
  try {
    await manageSubscription();
  } catch {
    Alert.alert("Couldn't open your subscriptions", 'Please try again from your phone\'s settings.');
  }
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  note: {
    marginTop: -Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  version: {
    textAlign: 'center',
  },
});
