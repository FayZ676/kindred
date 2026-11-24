import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type ProfilePhotoProps = {
  path: string | null;
  url: string | undefined;
  style: StyleProp<ImageStyle>;
  accessibilityLabel: string;
};

// A stored profile photo. Signed URLs change every time they are issued, so
// the image is cached by its storage path instead.
export function ProfilePhoto({ path, url, style, accessibilityLabel }: ProfilePhotoProps) {
  const theme = useTheme();
  return (
    <Image
      source={path && url ? { uri: url, cacheKey: path } : null}
      style={[{ backgroundColor: theme.backgroundElement }, style]}
      contentFit="cover"
      transition={150}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
