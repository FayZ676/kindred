import { useState, type ReactNode } from "react";
import {
  StyleSheet,
  View,
  type StyleProp,
  type TextLayoutEvent,
  type TextStyle,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";

type WrappedTextProps = {
  // What sits on the left, e.g. a photo; the text flows to its right.
  aside: ReactNode;
  asideWidth: number;
  asideHeight: number;
  // Above the text in the right-hand column, e.g. a heading.
  heading?: ReactNode;
  text: string;
  style: StyleProp<TextStyle>;
};

// Text that wraps around something beside it, as in a magazine: the lines
// that fit next to `aside` go there, and the rest carry on at full width
// below it. React Native has no text float, so the text is laid out once,
// invisibly, at the column's width to find where to split it.
export function WrappedText({
  aside,
  asideWidth,
  asideHeight,
  heading,
  text,
  style,
}: WrappedTextProps) {
  const [rowWidth, setRowWidth] = useState(0);
  // Includes the column's gap below the heading; 0 until measured.
  const [headingHeight, setHeadingHeight] = useState<number | null>(
    heading ? null : 0,
  );
  const [splitAt, setSplitAt] = useState<number | null>(null);
  const columnWidth = Math.max(0, rowWidth - asideWidth - Spacing.three);

  function findSplit(lines: TextLayoutEvent["nativeEvent"]["lines"]) {
    const room = asideHeight - (headingHeight ?? 0);
    let chars = 0;
    // Every line that starts beside the aside stays there, so the column runs
    // to the aside's bottom (or a little past it) and no gap opens up.
    for (const line of lines) {
      if (line.y >= room) break;
      chars += line.text.length;
    }
    setSplitAt(chars);
  }

  const beside = splitAt === null ? "" : text.slice(0, splitAt).trimEnd();
  const below = splitAt === null ? "" : text.slice(splitAt).trimStart();

  return (
    <View onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
      {columnWidth > 0 && headingHeight !== null && splitAt === null && (
        // Measures the full text at the column's width, then goes away.
        <ThemedText
          style={[style, styles.measure, { width: columnWidth }]}
          onTextLayout={(e) => findSplit(e.nativeEvent.lines)}
        >
          {text}
        </ThemedText>
      )}
      <View style={styles.row}>
        <View style={{ width: asideWidth }}>{aside}</View>
        <View style={styles.column}>
          {heading && (
            <View
              onLayout={(e) =>
                setHeadingHeight(e.nativeEvent.layout.height + Spacing.two)
              }
            >
              {heading}
            </View>
          )}
          {beside.length > 0 && <ThemedText style={style}>{beside}</ThemedText>}
        </View>
      </View>
      {below.length > 0 && <ThemedText style={style}>{below}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: {
    position: "absolute",
    opacity: 0,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  column: {
    flex: 1,
    gap: Spacing.two,
  },
});
