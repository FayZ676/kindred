import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionSheet } from "@/components/action-sheet";
import { NameAndAge } from "@/components/match-card";
import {
  carouselTotalHeight,
  PhotoCarousel,
} from "@/components/photo-carousel";
import { PhotoViewer } from "@/components/photo-viewer";
import { ProfilePhoto } from "@/components/profile-photo";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { WrappedText } from "@/components/wrapped-text";
import { Button } from "@/components/ui/button";
import { MaxContentWidth, Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatDistanceAway } from "@/lib/distance";
import { useSignedUrls } from "@/lib/photos";
import {
  useConnectionWith,
  useProfile,
  useRequestConnection,
  type ProfileCard,
} from "@/lib/profiles";
import { useSession } from "@/lib/session";

const CONNECTION_LABELS = {
  pending: "Request pending",
  declined: "Not connected",
  parted: "You parted ways",
} as const;

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);
  const connection = useConnectionWith(id);
  const request = useRequestConnection();
  const isMe = useSession().session?.user.id === id;
  const theme = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const card = profile.data;

  function askToConnect(card: ProfileCard) {
    Alert.alert(
      `Ask ${card.name} to connect?`,
      `${card.name} will be notified and can accept or decline.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Ask to connect",
          onPress: () =>
            request.mutate(card.id, {
              onSuccess: () => {
                Alert.alert(
                  "Request sent",
                  `We'll let you know when ${card.name} responds.`,
                );
                router.back();
              },
              onError: (error) =>
                Alert.alert("Couldn't send your request", error.message),
            }),
        },
      ],
    );
  }

  if (profile.isPending) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (profile.error || !card) {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText type="smallBold">
          This profile isn&apos;t available
        </ThemedText>
        {profile.error && (
          <ThemedText type="small" themeColor="textSecondary">
            {profile.error.message}
          </ThemedText>
        )}
      </ThemedView>
    );
  }

  const status = connection.data?.status;

  // Reporting is rare, so it waits in the options menu rather than beside
  // "Ask to connect".
  const report = {
    label: `Report ${card.name}`,
    icon: "exclamationmark.bubble" as const,
    destructive: true,
    onPress: () =>
      router.push({
        pathname: "/report/[id]",
        params: { id: card.id, name: card.name },
      }),
  };

  return (
    <ThemedView style={styles.container}>
      {!isMe && (
        <Stack.Screen
          options={{
            // iOS: the system pull-down menu. Android opens the action sheet.
            unstable_headerRightItems: () => [
              {
                type: "menu",
                label: "More options",
                icon: { type: "sfSymbol", name: "ellipsis" },
                menu: {
                  items: [
                    {
                      type: "action",
                      label: report.label,
                      icon: { type: "sfSymbol", name: report.icon },
                      destructive: true,
                      onPress: report.onPress,
                    },
                  ],
                },
              },
            ],
            headerRight: () => (
              <Pressable
                onPress={() => setMenuOpen(true)}
                accessibilityLabel="More options"
                hitSlop={12}
              >
                <SymbolView
                  name={{
                    ios: "ellipsis",
                    android: "more_horiz",
                    web: "more_horiz",
                  }}
                  tintColor={theme.text}
                  size={24}
                />
              </Pressable>
            ),
          }}
        />
      )}
      <ProfileBody card={card} />
      {!isMe && !connection.isPending && (
        <SafeAreaView edges={["bottom"]} style={styles.footer}>
          {status === "accepted" ? (
            <Button
              title="Message"
              onPress={() =>
                router.push({
                  pathname: "/chat/[id]",
                  params: { id: connection.data!.id },
                })
              }
            />
          ) : status ? (
            <ThemedText
              type="smallBold"
              themeColor="textSecondary"
              style={styles.status}
            >
              {CONNECTION_LABELS[status]}
            </ThemedText>
          ) : (
            <Button
              title="Ask to connect"
              onPress={() => askToConnect(card)}
              loading={request.isPending}
            />
          )}
        </SafeAreaView>
      )}
      <ActionSheet
        visible={menuOpen}
        actions={[report]}
        onClose={() => setMenuOpen(false)}
      />
    </ThemedView>
  );
}

// The full profile, words first: the profile photo small beside the name and
// age, then About with the other photos to swipe through beside it (the
// text wrapping below them), then each answer. Any photo opens a full-screen
// viewer of them all.
function ProfileBody({ card }: { card: ProfileCard }) {
  const paths = [card.profilePhoto, ...card.photos].filter(
    (p): p is string => p !== null,
  );
  const urls = useSignedUrls(paths);
  const [viewing, setViewing] = useState<string | null>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const asideWidth = Math.round(contentWidth * 0.42);

  const heading = (
    <ThemedText themeColor="textSecondary" style={styles.heading}>
      About me
    </ThemedText>
  );
  const carousel = (
    <PhotoCarousel
      paths={card.photos}
      urls={urls}
      width={asideWidth}
      name={card.name}
      onOpen={setViewing}
    />
  );

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.body}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View
          style={styles.identity}
          onLayout={(e) => setContentWidth(e.nativeEvent.layout.width)}
        >
          {card.profilePhoto && (
            <Pressable
              onPress={() => setViewing(card.profilePhoto)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo of ${card.name}. Tap to view larger.`}
            >
              <ProfilePhoto
                path={card.profilePhoto}
                url={urls[card.profilePhoto]}
                style={styles.avatar}
                accessibilityLabel={`Photo of ${card.name}`}
              />
            </Pressable>
          )}
          <View style={styles.identityText}>
            <NameAndAge name={card.name} age={card.age} size={32} />
            {card.distanceKm !== null && (
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={styles.distance}
              >
                {formatDistanceAway(card.distanceKm)}
              </ThemedText>
            )}
          </View>
        </View>

        {card.photos.length > 0 && asideWidth > 0 ? (
          card.about.length > 0 ? (
            <WrappedText
              key={card.about}
              aside={carousel}
              asideWidth={asideWidth}
              asideHeight={carouselTotalHeight(asideWidth, card.photos.length)}
              heading={heading}
              text={card.about}
              style={styles.answer}
            />
          ) : (
            carousel
          )
        ) : (
          card.about.length > 0 && (
            <View style={styles.section}>
              {heading}
              <ThemedText style={styles.answer}>{card.about}</ThemedText>
            </View>
          )
        )}

        {card.answers.map((answer) => (
          <View key={answer.question_id} style={styles.section}>
            <ThemedText themeColor="textSecondary" style={styles.heading}>
              {answer.prompt}
            </ThemedText>
            <ThemedText style={styles.answer}>“{answer.answer}”</ThemedText>
          </View>
        ))}
      </ScrollView>

      <PhotoViewer
        paths={paths}
        urls={urls}
        name={card.name}
        start={viewing}
        onClose={() => setViewing(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.two,
    padding: Spacing.four,
  },
  body: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  distance: {
    fontFamily: Type.italic,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  identityText: {
    flex: 1,
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
  },
  // Questions are quiet labels; the answers, in quotes, carry the voice.
  heading: {
    fontFamily: Type.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  answer: {
    fontFamily: Type.italic,
    fontSize: 20,
    lineHeight: 30,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  status: {
    textAlign: "center",
    paddingVertical: Spacing.three,
  },
});
