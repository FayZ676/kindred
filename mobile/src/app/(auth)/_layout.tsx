import { Stack } from 'expo-router';

import { Type } from '@/constants/theme';

// Signing out lands on the phone screen, never on a code screen left over
// from signing in (which would have no number to verify and no way back).
export const unstable_settings = { anchor: 'sign-in' };

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerTransparent: true,
        headerTitle: '',
        headerBackButtonDisplayMode: 'minimal',
        headerTitleStyle: { fontFamily: Type.bold },
      }}>
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="verify" />
    </Stack>
  );
}
