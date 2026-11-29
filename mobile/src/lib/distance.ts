// Distances in the member's own units: miles where the phone is set to US or
// UK measurements, kilometres everywhere else. The database always stores
// kilometres; only what members see and choose changes.
import { getLocales } from 'expo-localization';

const KM_PER_MILE = 1.609344;

const system = getLocales()[0]?.measurementSystem ?? 'metric';
export const usesMiles = system === 'us' || system === 'uk';

const unit = usesMiles ? 'mi' : 'km';
const toDisplay = (km: number) => (usesMiles ? km / KM_PER_MILE : km);

// "6 mi away", "Less than 1 km away".
export function formatDistanceAway(km: number) {
  const value = Math.round(toDisplay(km));
  return value < 1 ? `Less than 1 ${unit} away` : `${value.toLocaleString()} ${unit} away`;
}

// A search radius, e.g. "100 mi", or "Anywhere" for none.
export function formatRadius(km: number | null) {
  return km === null ? 'Anywhere' : `${Math.round(toDisplay(km)).toLocaleString()} ${unit}`;
}

// The search radii offered when choosing preferences, as kilometres to store.
// null means anywhere: long-distance relationships are common in the community.
const RADII = usesMiles ? [25, 50, 100, 250].map((mi) => Math.round(mi * KM_PER_MILE)) : [50, 100, 250, 500];

export function radiusOptions(current: number | null) {
  // Keep a radius chosen in other units (or an older default) selectable.
  const radii = current === null || RADII.includes(current) ? RADII : [...RADII, current].sort((a, b) => a - b);
  return [...radii.map((km) => ({ value: km, label: formatRadius(km) })), { value: null, label: 'Anywhere' }];
}

// The suggested radius for a new member: 100 km, or 50 miles (80 km).
export const DEFAULT_RADIUS_KM = usesMiles ? Math.round(50 * KM_PER_MILE) : 100;
