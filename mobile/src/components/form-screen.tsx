import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type FormScreenProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  error?: string | null;
  // Pinned below the scrolling content: usually the step's Continue button.
  footer: ReactNode;
}>;

// The frame for onboarding steps and other forms: a heading, scrolling content that
// stays clear of the keyboard, any error, and the footer actions.
export function FormScreen({ title, subtitle, error, footer, children }: FormScreenProps) {
  return (
    <ThemedView style={styles.container}>
      {/* Always below a solid header, which already clears the status bar. */}
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets>
          <View style={styles.header}>
            <ThemedText type="subtitle">{title}</ThemedText>
            {subtitle && <ThemedText themeColor="textSecondary">{subtitle}</ThemedText>}
          </View>
          {children}
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
});
