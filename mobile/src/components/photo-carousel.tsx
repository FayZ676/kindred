import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ProfilePhoto } from '@/components/profile-photo';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PhotoSource } from '@/lib/photos';

type PhotoCarouselProps = {
  paths: string[];
  sources: Record<string, PhotoSource>;
  width: number;
  name: string;
  onOpen: (path: string) => void;
};

export const carouselHeight = (width: number) => width * (5 / 4);
const DOTS_HEIGHT = Spacing.three;
export const carouselTotalHeight = (width: number, count: number) =>
  carouselHeight(width) + (count > 1 ? DOTS_HEIGHT : 0);

// Photos to swipe through one at a time, with dots for where you are.
// Tapping one opens it full screen.
export function PhotoCarousel({ paths, sources, width, name, onOpen }: PhotoCarouselProps) {
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const height = carouselHeight(width);

  return (
    <View>
      <FlatList
        data={paths}
        keyExtractor={(p) => p}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={[styles.list, { width, height }]}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <Pressable
            onPress={() => onOpen(item)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Photo ${i + 1} of ${paths.length} of ${name}. Tap to view larger.`}>
            <ProfilePhoto
              source={sources[item]}
              style={{ width, height }}
              accessibilityLabel={`Photo of ${name}`}
            />
          </Pressable>
        )}
      />
      {paths.length > 1 && (
        <View style={styles.dots}>
          {paths.map((p, i) => (
            <View
              key={p}
              style={[styles.dot, { backgroundColor: i === index ? theme.text : theme.backgroundSelected }]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: Spacing.three,
    overflow: 'hidden',
    flexGrow: 0,
  },
  dots: {
    height: DOTS_HEIGHT,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
