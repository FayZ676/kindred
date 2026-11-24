import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useDraft } from '@/lib/onboarding-draft';

// Two decimal places is about a kilometre: enough for distances, without
// storing where anyone lives.
const round = (degrees: number) => Math.round(degrees * 100) / 100;

async function describe(latitude: number, longitude: number): Promise<string | null> {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (!place) return null;
    return [place.city ?? place.subregion ?? place.region, place.country].filter(Boolean).join(', ');
  } catch {
    return null;
  }
}

export default function LocationScreen() {
  const theme = useTheme();
  const { draft, update } = useDraft();
  const [place, setPlace] = useState(
    draft.latitude !== null && draft.longitude !== null
      ? { latitude: draft.latitude, longitude: draft.longitude, name: draft.placeName }
      : null,
  );
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<'locating' | 'searching' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ensurePermission() {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) {
      setError('Location access is off. You can allow it in Settings, or search for your city instead.');
    }
    return granted;
  }

  async function useCurrentLocation() {
    setError(null);
    setBusy('locating');
    try {
      if (!(await ensurePermission())) return;
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const latitude = round(coords.latitude);
      const longitude = round(coords.longitude);
      setPlace({ latitude, longitude, name: await describe(latitude, longitude) });
    } catch {
      setError("Couldn't find your location. Try searching for your city instead.");
    } finally {
      setBusy(null);
    }
  }

  async function searchCity() {
    const query = search.trim();
    if (!query) return;
    setError(null);
    setBusy('searching');
    try {
      // Android's geocoder needs location permission too.
      if (!(await ensurePermission())) return;
      const [match] = await Location.geocodeAsync(query);
      if (!match) {
        setError(`Couldn't find "${query}". Try adding the country.`);
        return;
      }
      const latitude = round(match.latitude);
      const longitude = round(match.longitude);
      setPlace({ latitude, longitude, name: (await describe(latitude, longitude)) ?? query });
    } catch {
      setError(`Couldn't find "${query}". Try adding the country.`);
    } finally {
      setBusy(null);
    }
  }

  function next() {
    if (!place) return;
    update({ latitude: place.latitude, longitude: place.longitude, placeName: place.name });
    router.push('/onboarding/preferences');
  }

  return (
    <FormScreen
      title="Where are you?"
      subtitle="Members only ever see how far away you are, rounded to the kilometre."
      error={error}
      footer={<Button title="Continue" onPress={next} disabled={!place || busy !== null} />}>
      <Button
        title="Use my current location"
        variant={place ? 'plain' : 'primary'}
        onPress={useCurrentLocation}
        loading={busy === 'locating'}
        disabled={busy !== null}
      />

      <View style={styles.search}>
        <ThemedText type="smallBold">Or search for your city</ThemedText>
        <TextField
          accessibilityLabel="City"
          placeholder="e.g. Austin, Texas"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="words"
          returnKeyType="search"
          onSubmitEditing={searchCity}
        />
        <Button
          variant="plain"
          title="Search"
          onPress={searchCity}
          loading={busy === 'searching'}
          disabled={!search.trim() || busy !== null}
        />
      </View>

      {place && (
        <View style={[styles.place, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">{place.name ?? 'Location found'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {place.latitude.toFixed(2)}, {place.longitude.toFixed(2)}
          </ThemedText>
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  search: {
    gap: Spacing.two,
  },
  place: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
  },
});
