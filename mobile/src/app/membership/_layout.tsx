import { Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signOut } from '@/lib/push';

// Where onboarded members land until they are members: the end of onboarding
// for someone new, and where a lapsed member comes back to.
export default function MembershipLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerShadowVisible: false,
        headerTintColor: theme.text,
        headerTitle: '',
        headerTitleStyle: { fontFamily: Type.bold },
      }}>
      <Stack.Screen
        name="index"
        options={{
          // The only way out without subscribing, so no one is stuck here.
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={signOut} hitSlop={8}>
              <ThemedText type="smallBold">Sign out</ThemedText>
            </Pressable>
          ),
        }}
      />
    </Stack>
  );
}
