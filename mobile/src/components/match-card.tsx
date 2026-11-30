import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDistanceAway } from '@/lib/distance';
import type { PhotoSource } from '@/lib/photos';
import type { ProfileCard } from '@/lib/profiles';

// A match in the list: photo, name and age, and the start of their about.
export function MatchCard({ card, photo }: { card: ProfileCard; photo: PhotoSource | undefined }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${card.age}`}
      onPress={() => router.push({ pathname: '/profile/[id]', params: { id: card.id } })}
      style={({ pressed }) => [
        styles.card,
        { borderColor: theme.backgroundSelected, opacity: pressed ? 0.8 : 1 },
      ]}>
      <View style={styles.header}>
        <ProfilePhoto
          source={photo}
          style={styles.photo}
          accessibilityLabel={`Photo of ${card.name}`}
        />
        <View style={styles.identity}>
          <NameAndAge name={card.name} age={card.age} size={30} />
          {card.distanceKm !== null && (
            <ThemedText type="small" themeColor="textSecondary">
              {formatDistanceAway(card.distanceKm)}
            </ThemedText>
          )}
        </View>
      </View>
      {card.about.length > 0 && (
        <ThemedText style={styles.about} numberOfLines={6}>
          {card.about}
        </ThemedText>
      )}
    </Pressable>
  );
}

export function NameAndAge({ name, age, size }: { name: string; age: number; size: number }) {
  return (
    <ThemedText style={[styles.name, { fontSize: size, lineHeight: size * 1.2 }]}>
      {name},{' '}
      <ThemedText themeColor="textSecondary" style={[styles.age, { fontSize: size, lineHeight: size * 1.2 }]}>
        {age}
      </ThemedText>
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  photo: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  identity: {
    flex: 1,
    gap: Spacing.one,
  },
  name: {
    fontFamily: Type.bold,
  },
  age: {
    fontFamily: Type.regular,
  },
  about: {
    fontFamily: Type.italic,
    fontSize: 17,
    lineHeight: 25,
  },
});
