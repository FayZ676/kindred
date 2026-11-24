import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerTransparent: true, headerTitle: '', headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="verify" />
    </Stack>
  );
}
