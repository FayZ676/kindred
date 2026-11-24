import { ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useMember } from '@/lib/member';
import { useSession } from '@/lib/session';
import { signOut } from '@/lib/push';

// Placeholder until settings are built: who's signed in, and signing out.
export default function MeScreen() {
  const { session } = useSession();
  const { profile } = useMember();

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <ThemedText type="subtitle">{profile?.name}</ThemedText>
      <ThemedText themeColor="textSecondary">+{session?.user.phone}</ThemedText>
      <ThemedText themeColor="textSecondary">{session?.user.email}</ThemedText>
      <Button variant="plain" title="Sign out" onPress={signOut} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
});
