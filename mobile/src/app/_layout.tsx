import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { MemberProvider, useMember } from '@/lib/member';
import { queryClient } from '@/lib/query';
import { currentStep } from '@/lib/onboarding';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <MemberProvider>
            <RootNavigator />
          </MemberProvider>
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

// Three mutually exclusive areas: signed out (auth), signed in but not
// finished onboarding, and the app itself. The splash screen stays up until
// the session and profile are loaded, so no one sees the wrong area flash by.
function RootNavigator() {
  const { session, isLoading: sessionLoading } = useSession();
  const { profile, answerCount, isLoading: memberLoading, error, refresh } = useMember();
  const isLoading = sessionLoading || memberLoading;

  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);

  if (isLoading) return null;
  // Without the profile we can't tell onboarding from the app, and guessing
  // would send an existing member back through onboarding.
  if (error) return <LoadError message={error} onRetry={refresh} />;

  const signedIn = !!session;
  const onboarded = signedIn && currentStep(session.user, profile, answerCount) === null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false);
  return (
    <ThemedView style={styles.error}>
      <SafeAreaView style={styles.errorContent}>
        <ThemedText type="subtitle">Couldn&apos;t load your profile</ThemedText>
        <ThemedText themeColor="textSecondary">{message}</ThemedText>
        <Button
          title="Try again"
          loading={retrying}
          onPress={async () => {
            setRetrying(true);
            await onRetry();
            setRetrying(false);
          }}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  error: {
    flex: 1,
  },
  errorContent: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
});
