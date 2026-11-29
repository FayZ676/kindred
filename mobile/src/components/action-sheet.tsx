import type { SFSymbol } from 'expo-symbols';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// icon is an SF Symbol, shown where the action appears in an iOS menu.
export type SheetAction = { label: string; onPress: () => void; destructive?: boolean; icon?: SFSymbol };

type ActionSheetProps = {
  visible: boolean;
  actions: SheetAction[];
  onClose: () => void;
};

// A list of actions sliding up from the bottom, the same on iOS and Android
// (Android alerts only fit three buttons).
export function ActionSheet({ visible, actions, onClose }: ActionSheetProps) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: theme.background }]}>
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              action.onPress();
            }}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText themeColor={action.destructive ? 'danger' : 'text'}>{action.label}</ThemedText>
          </Pressable>
        ))}
        <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.row}>
          <ThemedText type="smallBold">Cancel</ThemedText>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  row: {
    minHeight: 52,
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
