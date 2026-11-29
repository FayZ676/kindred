import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  small: {
    fontFamily: Type.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  smallBold: {
    fontFamily: Type.bold,
    fontSize: 15,
    lineHeight: 21,
  },
  default: {
    fontFamily: Type.regular,
    fontSize: 17,
    lineHeight: 25,
  },
  title: {
    fontFamily: Type.bold,
    fontSize: 48,
    lineHeight: 54,
  },
  subtitle: {
    fontFamily: Type.bold,
    fontSize: 32,
    lineHeight: 40,
  },
  link: {
    fontFamily: Type.regular,
    lineHeight: 30,
    fontSize: 15,
  },
  linkPrimary: {
    fontFamily: Type.regular,
    lineHeight: 30,
    fontSize: 15,
    color: '#3c87f7',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
