import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { PhotoSource } from '@/lib/photos';

type ProfilePhotoProps = {
  source: PhotoSource | undefined;
  style: StyleProp<ImageStyle>;
  accessibilityLabel: string;
};

// A stored profile photo, or a placeholder until its source arrives.
export function ProfilePhoto({ source, style, accessibilityLabel }: ProfilePhotoProps) {
  const theme = useTheme();
  return (
    <Image
      source={source ?? null}
      style={[{ backgroundColor: theme.backgroundElement }, style]}
      contentFit="cover"
      transition={150}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
