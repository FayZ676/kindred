// The rounded bar the chat composer and voice recorder share, and the round
// buttons that sit in it, so switching between typing and recording keeps
// the same shape.
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const PILL_BUTTON_SIZE = 40;

export function PillBar({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
      ]}>
      {children}
    </View>
  );
}

// `filled` is the main action (send): the text color, standing out from the
// bar. The others are a shade off the bar.
export function CircleButton({
  icon,
  label,
  onPress,
  filled = false,
  disabled = false,
  busy = false,
}: {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
  busy?: boolean;
}) {
  const theme = useTheme();
  const tint = filled ? theme.background : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: filled ? theme.text : theme.backgroundSelected },
        { opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={tint} /> : <SymbolView name={icon} tintColor={tint} size={20} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    padding: 6,
    borderWidth: 1,
    borderRadius: (PILL_BUTTON_SIZE + 12) / 2,
    minHeight: PILL_BUTTON_SIZE + 12,
  },
  button: {
    width: PILL_BUTTON_SIZE,
    height: PILL_BUTTON_SIZE,
    borderRadius: PILL_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
