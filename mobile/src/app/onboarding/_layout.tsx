import { Stack } from 'expo-router';

import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DraftProvider } from '@/lib/onboarding-draft';

export default function OnboardingLayout() {
  const theme = useTheme();
  return (
    <DraftProvider>
      <Stack
        screenOptions={{
          // Solid, like the rest of the app, so FormScreen needn't make room under it.
          headerStyle: { backgroundColor: theme.background },
          headerShadowVisible: false,
          headerTintColor: theme.text,
          headerTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { fontFamily: Type.bold },
        }}>
        {/* Steps that start a new stage can't go back into the one before. */}
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="email" options={{ headerBackVisible: false }} />
        <Stack.Screen name="about-you" options={{ headerBackVisible: false }} />
        <Stack.Screen name="photos" options={{ headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="questions" options={{ headerBackVisible: false, gestureEnabled: false }} />
      </Stack>
    </DraftProvider>
  );
}
