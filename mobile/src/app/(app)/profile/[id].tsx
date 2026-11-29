import { Image, type ImageStyle } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NameAndAge } from '@/components/match-card';
import { ProfilePhoto } from '@/components/profile-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { formatDistanceAway } from '@/lib/distance';
import { useSignedUrls } from '@/lib/photos';
import { useConnectionWith, useProfile, useRequestConnection, type ProfileCard } from '@/lib/profiles';
import { useSession } from '@/lib/session';

const CONNECTION_LABELS = {
  pending: 'Request pending',
  declined: 'Not connected',
  parted: 'You parted ways',
} as const;

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);
  const connection = useConnectionWith(id);
  const request = useRequestConnection();
  const isMe = useSession().session?.user.id === id;

  const card = profile.data;

  function askToConnect(card: ProfileCard) {
    Alert.alert(`Ask ${card.name} to connect?`, `${card.name} will be notified and can accept or decline.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Ask to connect',
        onPress: () =>
          request.mutate(card.id, {
            onSuccess: () => {
              Alert.alert('Request sent', `We'll let you know when ${card.name} responds.`);
              router.back();
            },
            onError: (error) => Alert.alert("Couldn't send your request", error.message),
          }),
      },
    ]);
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
        <ThemedText type="smallBold">This profile isn&apos;t available</ThemedText>
        {profile.error && (
          <ThemedText type="small" themeColor="textSecondary">
            {profile.error.message}
          </ThemedText>
        )}
      </ThemedView>
    );
  }

  const status = connection.data?.status;

  return (
    <ThemedView style={styles.container}>
      <ProfileBody card={card} />
      {!isMe && !connection.isPending && (
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {status === 'accepted' ? (
            <Button
              title="Message"
              onPress={() =>
                router.push({ pathname: '/chat/[id]', params: { id: connection.data!.id } })
              }
            />
          ) : status ? (
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.status}>
              {CONNECTION_LABELS[status]}
            </ThemedText>
          ) : (
            <Button title="Ask to connect" onPress={() => askToConnect(card)} loading={request.isPending} />
          )}
          {/* Once there's a conversation, reporting lives in its options menu. */}
          {!status && (
            <Button
              variant="plain"
              title={`Report ${card.name}`}
              onPress={() => router.push({ pathname: '/report/[id]', params: { id: card.id, name: card.name } })}
            />
          )}
        </SafeAreaView>
      )}
    </ThemedView>
  );
}

// The full profile, words first (as in the mockups): name and age, then the
// profile photo at a modest size beside About, then each answer. Extra photos
// sit at the end as thumbnails; any photo opens full screen when tapped.
function ProfileBody({ card }: { card: ProfileCard }) {
  const paths = [card.profilePhoto, ...card.photos].filter((p): p is string => p !== null);
  const urls = useSignedUrls(paths);
  const [viewing, setViewing] = useState<string | null>(null);

  const photo = (path: string, style: StyleProp<ImageStyle>, label: string) => (
    <Pressable
      key={path}
      onPress={() => setViewing(path)}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${label}. Tap to view larger.`}>
      <ProfilePhoto path={path} url={urls[path]} style={style} accessibilityLabel={label} />
    </Pressable>
  );

  return (
    <>
      <ScrollView contentContainerStyle={styles.body} contentInsetAdjustmentBehavior="automatic">
        <View style={styles.identity}>
          <NameAndAge name={card.name} age={card.age} size={36} />
          {card.distanceKm !== null && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.distance}>
              {formatDistanceAway(card.distanceKm)}
            </ThemedText>
          )}
        </View>

        <View style={styles.intro}>
          {card.profilePhoto && (
            <View style={styles.introPhoto}>
              {photo(card.profilePhoto, styles.mainPhoto, `Photo of ${card.name}`)}
            </View>
          )}
          {card.about.length > 0 && (
            <View style={[styles.section, styles.introText]}>
              <ThemedText style={styles.heading}>About me</ThemedText>
              <ThemedText style={styles.answer}>{card.about}</ThemedText>
            </View>
          )}
        </View>

        {card.answers.map((answer) => (
          <View key={answer.question_id} style={styles.section}>
            <ThemedText style={styles.heading}>{answer.prompt}</ThemedText>
            <ThemedText style={styles.answer}>{answer.answer}</ThemedText>
          </View>
        ))}

        {card.photos.length > 0 && (
          <View style={styles.thumbnails}>
            {card.photos.map((path) => photo(path, styles.thumbnail, `Another photo of ${card.name}`))}
          </View>
        )}
      </ScrollView>

      <Modal visible={viewing !== null} animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable
          style={styles.viewer}
          onPress={() => setViewing(null)}
          accessibilityRole="button"
          accessibilityLabel="Close photo">
          {viewing && (
            <Image
              source={{ uri: urls[viewing], cacheKey: viewing }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  body: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  identity: {
    gap: Spacing.one,
  },
  distance: {
    fontFamily: Type.italic,
  },
  // Beside About, the photo takes about two-fifths of the width.
  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  introPhoto: {
    width: '42%',
  },
  introText: {
    flex: 1,
  },
  mainPhoto: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: Spacing.three,
  },
  thumbnails: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  thumbnail: {
    width: 96,
    aspectRatio: 4 / 5,
    borderRadius: Spacing.two,
  },
  viewer: {
    flex: 1,
    backgroundColor: '#000',
  },
  section: {
    gap: Spacing.two,
  },
  heading: {
    fontFamily: Type.bold,
    fontSize: 24,
    lineHeight: 30,
  },
  answer: {
    fontFamily: Type.italic,
    fontSize: 18,
    lineHeight: 27,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  status: {
    textAlign: 'center',
    paddingVertical: Spacing.three,
  },
});
