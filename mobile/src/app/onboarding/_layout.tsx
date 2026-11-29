import { Stack } from 'expo-router';

import { Type } from '@/constants/theme';
import { DraftProvider } from '@/lib/onboarding-draft';

export default function OnboardingLayout() {
  return (
    <DraftProvider>
      <Stack
        screenOptions={{
          headerTransparent: true,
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
