import * as Location from 'expo-location';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Two decimal places is about a kilometre: enough for distances, without
// storing where anyone lives.
const round = (degrees: number) => Math.round(degrees * 100) / 100;

type Described = Pick<Place, 'name' | 'country' | 'countryCode'>;

async function describe(latitude: number, longitude: number): Promise<Described> {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (!place) return { name: null, country: null, countryCode: null };
    return {
      name: [place.city ?? place.subregion ?? place.region, place.country].filter(Boolean).join(', '),
      country: place.country,
      countryCode: place.isoCountryCode,
    };
  } catch {
    return { name: null, country: null, countryCode: null };
  }
}

// country and countryCode are null when the geocoder can't tell, or for a
// place set earlier and passed back in as initial.
export type Place = {
  latitude: number;
  longitude: number;
  name: string | null;
  country: string | null;
  countryCode: string | null;
};

type LocationFormProps = {
  title: string;
  subtitle: string;
  submitLabel: string;
  initial: Place | null;
  // May throw; the message is shown to the member.
  onSubmit: (place: Place) => Promise<void> | void;
};

// Where the member is, from the device's location or a city search, rounded
// before anything is stored. Onboarding and settings both use it.
export function LocationForm({ title, subtitle, submitLabel, initial, onSubmit }: LocationFormProps) {
  const theme = useTheme();
  const [place, setPlace] = useState<Place | null>(initial);
  const [saving, setSaving] = useState(false);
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
      setPlace({ latitude, longitude, ...(await describe(latitude, longitude)) });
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
      const described = await describe(latitude, longitude);
      setPlace({ latitude, longitude, ...described, name: described.name ?? query });
    } catch {
      setError(`Couldn't find "${query}". Try adding the country.`);
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    if (!place) return;
    setError(null);
    setSaving(true);
    try {
      await onSubmit(place);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your location.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScreen
      title={title}
      subtitle={subtitle}
      error={error}
      footer={
        <Button title={submitLabel} onPress={submit} disabled={!place || busy !== null} loading={saving} />
      }>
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
            Only you see this. Others see how far away you are.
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
