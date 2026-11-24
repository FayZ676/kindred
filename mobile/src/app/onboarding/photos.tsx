import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMember } from '@/lib/member';
import { stepRoutes } from '@/lib/onboarding';
import { deletePhoto, pickAndUploadPhoto, useSignedUrls } from '@/lib/photos';
import { supabase } from '@/lib/supabase';

const EXTRA_PHOTOS = 3;

// Slot 0 is the profile photo (required to appear in matches); slots 1–3
// are optional extras.
export default function PhotosScreen() {
  const { profile, refresh } = useMember();
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const main = profile?.profile_photo_path ?? null;
  const extras = profile?.photo_paths ?? [];
  const slots = [main, ...Array.from({ length: EXTRA_PHOTOS }, (_, i) => extras[i] ?? null)];
  const urls = useSignedUrls(slots.filter((p): p is string => p !== null));

  async function save(nextMain: string | null, nextExtras: string[]) {
    if (!profile) return;
    const { error } = await supabase
      .from('profiles')
      .update({ profile_photo_path: nextMain, photo_paths: nextExtras })
      .eq('id', profile.id);
    if (error) throw error;
    await refresh();
  }

  async function choose(slot: number) {
    if (!profile) return;
    setError(null);
    setBusySlot(slot);
    try {
      const path = await pickAndUploadPhoto(profile.id);
      if (!path) return;
      const replaced = slots[slot];
      if (slot === 0) {
        await save(path, extras);
      } else {
        const nextExtras = [...extras];
        if (replaced) nextExtras[nextExtras.indexOf(replaced)] = path;
        else nextExtras.push(path);
        await save(main, nextExtras);
      }
      // Tidy up the file it replaced; a leftover file is harmless if this fails.
      if (replaced) deletePhoto(replaced).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload that photo. Please try again.");
    } finally {
      setBusySlot(null);
    }
  }

  async function remove(slot: number) {
    const path = slots[slot];
    if (!path) return;
    setError(null);
    setBusySlot(slot);
    try {
      await save(main, extras.filter((p) => p !== path));
      await deletePhoto(path).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't remove that photo.");
    } finally {
      setBusySlot(null);
    }
  }

  function onPressSlot(slot: number) {
    if (!slots[slot]) {
      choose(slot);
      return;
    }
    Alert.alert(slot === 0 ? 'Profile photo' : 'Photo', undefined, [
      { text: 'Replace', onPress: () => choose(slot) },
      // The profile photo can be replaced but not removed: matching needs one.
      ...(slot === 0 ? [] : [{ text: 'Remove', style: 'destructive' as const, onPress: () => remove(slot) }]),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <FormScreen
      title="Add your photos"
      subtitle="A clear photo of your face first. Up to three more if you like."
      error={error}
      footer={
        <Button
          title="Continue"
          onPress={() => router.replace(stepRoutes.answers)}
          disabled={!main || busySlot !== null}
        />
      }>
      <View style={styles.grid}>
        {slots.map((path, slot) => (
          <PhotoSlot
            key={slot}
            label={slot === 0 ? 'Profile photo' : `Photo ${slot + 1}`}
            url={path ? urls[path] : undefined}
            filled={!!path}
            busy={busySlot === slot}
            disabled={busySlot !== null}
            onPress={() => onPressSlot(slot)}
          />
        ))}
      </View>
    </FormScreen>
  );
}

type PhotoSlotProps = {
  label: string;
  url: string | undefined;
  filled: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
};

function PhotoSlot({ label, url, filled, busy, disabled, onPress }: PhotoSlotProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={filled ? `${label}, tap to change` : `Add ${label.toLowerCase()}`}
      onPress={onPress}
      disabled={disabled}
      style={[styles.slot, { backgroundColor: theme.backgroundElement }]}>
      {url && <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" />}
      {busy ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        !filled && (
          <View style={styles.empty}>
            <ThemedText type="subtitle" themeColor="textSecondary">
              +
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {label}
            </ThemedText>
          </View>
        )
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  slot: {
    width: '47%',
    aspectRatio: 4 / 5,
    borderRadius: Spacing.three,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
  },
});
