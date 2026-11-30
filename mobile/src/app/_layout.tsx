import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuoteSplash } from '@/components/quote-splash';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Colors, Spacing } from '@/constants/theme';
import { devSkipQuote, useDevSignIn } from '@/lib/dev-shortcuts';
import { MemberProvider, useMember } from '@/lib/member';
import { queryClient } from '@/lib/query';
import { currentStep } from '@/lib/onboarding';
import { usePurchasesIdentity } from '@/lib/purchases';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

// Averia Serif Libre. Builds embed it (expo-font in app.json); loading it here
// too covers the web, and development builds made before a font was added.
const FONTS: Record<string, number> = {
  'AveriaSerifLibre-Regular': require('@/assets/fonts/AveriaSerifLibre-Regular.ttf'),
  'AveriaSerifLibre-Italic': require('@/assets/fonts/AveriaSerifLibre-Italic.ttf'),
  'AveriaSerifLibre-Bold': require('@/assets/fonts/AveriaSerifLibre-Bold.ttf'),
  'AveriaSerifLibre-BoldItalic': require('@/assets/fonts/AveriaSerifLibre-BoldItalic.ttf'),
  'AveriaSerifLibre-Light': require('@/assets/fonts/AveriaSerifLibre-Light.ttf'),
};

// The navigators' screen backgrounds follow the app's own colours, so cards
// (backgroundElement) stand out against the page in light mode as in dark.
const navigationThemes = {
  light: { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: Colors.light.background } },
  dark: { ...DarkTheme, colors: { ...DarkTheme.colors, background: Colors.dark.background } },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={navigationThemes[colorScheme === 'dark' ? 'dark' : 'light']}>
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

// Four mutually exclusive areas: signed out (auth), signed in but not
// finished onboarding, onboarded but not a member (the paywall, where the
// free trial starts), and the app itself. The splash screen stays up until
// the session and profile are loaded, so no one sees the wrong area flash by.
function RootNavigator() {
  const { session, isLoading: sessionLoading } = useSession();
  const { profile, answerCount, isMember, isLoading: memberLoading, error, refresh } = useMember();
  const [fontsLoaded] = useFonts(FONTS);
  // One quote per launch, before the app itself.
  const [quoteShown, setQuoteShown] = useState(false);
  const finishQuote = useCallback(() => setQuoteShown(true), []);
  useDevSignIn(!!session);
  usePurchasesIdentity(session?.user.id);
  const isLoading = sessionLoading || memberLoading || !fontsLoaded;

  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);

  if (isLoading) return null;
  // Without the profile we can't tell onboarding from the app, and guessing
  // would send an existing member back through onboarding.
  if (error) return <LoadError message={error} onRetry={refresh} />;

  const signedIn = !!session;
  const onboarded = signedIn && currentStep(session.user, profile, answerCount) === null;
  const inApp = onboarded && isMember;

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={inApp}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={onboarded && !isMember}>
          <Stack.Screen name="membership" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {inApp && !quoteShown && !devSkipQuote && <QuoteSplash onDone={finishQuote} />}
    </>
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
