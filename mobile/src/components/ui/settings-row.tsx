import { router, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SettingsRowProps = {
  label: string;
  value?: string;
  // A row links somewhere, runs an action, or holds a control (e.g. a switch).
  href?: Href;
  onPress?: () => void;
  accessory?: ReactNode;
  destructive?: boolean;
};

export function SettingsRow({ label, value, href, onPress, accessory, destructive = false }: SettingsRowProps) {
  const theme = useTheme();
  const tappable = !!href || !!onPress;

  // Navigates on press rather than through <Link asChild>, which drops a
  // style that depends on the pressed state (the row's whole layout).
  return (
    <Pressable
      accessibilityRole={tappable ? 'button' : undefined}
      onPress={href ? () => router.push(href) : onPress}
      disabled={!tappable}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      <ThemedText themeColor={destructive ? 'danger' : 'text'} numberOfLines={1} style={styles.label}>
        {label}
      </ThemedText>
      {value !== undefined ? (
        <ThemedText themeColor="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </ThemedText>
      ) : (
        <View style={styles.value} />
      )}
      {accessory}
      {href && (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          tintColor={theme.textSecondary}
          size={14}
        />
      )}
    </Pressable>
  );
}

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.sectionTitle}>
        {title}
      </ThemedText>
      <View style={[styles.group, { backgroundColor: theme.backgroundElement }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  // The label keeps its full width; a long value (an email) is shortened.
  label: {
    flexShrink: 0,
  },
  value: {
    flex: 1,
    textAlign: 'right',
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: Spacing.three,
  },
  group: {
    borderRadius: Spacing.three,
    overflow: 'hidden',
  },
});
