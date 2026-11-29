import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { author, nextQuote, readingTimeMs, typeset, type Quote } from '@/lib/quotes';

// A quote to open the session, over the app: it fades in, stays long enough
// to read, then fades away. Tapping skips it. Shows nothing if there are no
// quotes (or they couldn't load), so it never stands in the member's way.
export function QuoteSplash({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [quote, setQuote] = useState<Quote | null>(null);

  useEffect(() => {
    let current = true;
    nextQuote()
      .then((q) => {
        if (!current) return;
        if (q) setQuote(q);
        else onDone();
      })
      .catch(() => current && onDone());
    return () => {
      current = false;
    };
  }, [onDone]);

  useEffect(() => {
    if (!quote) return;
    const timer = setTimeout(onDone, readingTimeMs(quote));
    return () => clearTimeout(timer);
  }, [quote, onDone]);

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      exiting={FadeOut.duration(500)}
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }]}>
      <Pressable
        style={styles.container}
        onPress={onDone}
        accessibilityRole="button"
        accessibilityLabel={quote ? `${quote.body} ${quote.source ?? ''}. Tap to continue.` : 'Continue'}>
        {quote && (
          <Animated.View entering={FadeIn.duration(700).delay(150)} style={styles.quote}>
            <ThemedText themeColor="textSecondary" style={styles.body}>
              “{typeset(quote.body)}”
            </ThemedText>
            {quote.source && (
              <ThemedText themeColor="textSecondary" style={styles.source}>
                — {author(quote.source)}
              </ThemedText>
            )}
          </Animated.View>
        )}
        <View />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.five,
  },
  quote: {
    width: '100%',
    maxWidth: MaxContentWidth / 2,
    gap: Spacing.three,
  },
  body: {
    fontFamily: Type.italic,
    fontSize: 20,
    lineHeight: 28,
  },
  source: {
    fontFamily: Type.italic,
    fontSize: 17,
    lineHeight: 24,
  },
});
