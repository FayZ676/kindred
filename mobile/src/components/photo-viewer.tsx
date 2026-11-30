import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import type { PhotoSource } from "@/lib/photos";

type PhotoViewerProps = {
  paths: string[];
  sources: Record<string, PhotoSource>;
  name: string;
  // The photo to open on, or null when the viewer is closed.
  start: string | null;
  onClose: () => void;
};

// All of a member's photos full screen, to swipe through, opening on the one
// that was tapped.
export function PhotoViewer({
  paths,
  sources,
  name,
  start,
  onClose,
}: PhotoViewerProps) {
  return (
    <Modal
      visible={start !== null}
      animationType="fade"
      onRequestClose={onClose}
    >
      {start !== null && (
        <Photos
          paths={paths}
          sources={sources}
          name={name}
          initial={Math.max(0, paths.indexOf(start))}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function Photos({
  paths,
  sources,
  name,
  initial,
  onClose,
}: Omit<PhotoViewerProps, "start"> & { initial: number }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(initial);

  return (
    <View style={styles.backdrop}>
      <FlatList
        data={paths}
        keyExtractor={(p) => p}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initial}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        onMomentumScrollEnd={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item, index: i }) => (
          <Image
            source={sources[item] ?? null}
            style={{ width, height: "100%" }}
            contentFit="contain"
            accessibilityLabel={`Photo ${i + 1} of ${paths.length} of ${name}`}
          />
        )}
      />
      <SafeAreaView
        style={styles.overlay}
        edges={["top"]}
        pointerEvents="box-none"
      >
        <View style={styles.bar} pointerEvents="box-none">
          {paths.length > 1 ? (
            <ThemedText type="smallBold" style={styles.count}>
              {index + 1} / {paths.length}
            </ThemedText>
          ) : (
            <View />
          )}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close photos"
            hitSlop={12}
          >
            <SymbolView
              name={{ ios: "xmark", android: "close", web: "close" }}
              tintColor="#fff"
              size={24}
            />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#000",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  bar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  count: {
    color: "#fff",
  },
});
