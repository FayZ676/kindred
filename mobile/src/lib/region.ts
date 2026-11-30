// During the beta Kindred is only in the US and Canada. US territories count
// as the US: Puerto Rico, the US Virgin Islands, Guam, American Samoa and the
// Northern Mariana Islands.
const BETA_COUNTRIES = new Set(['US', 'CA', 'PR', 'VI', 'GU', 'AS', 'MP']);

export const OUTSIDE_MESSAGE = 'During the beta, Kindred is only available in the US and Canada.';

// An ISO 3166 code, as the device's geocoder gives it.
export function isInBetaRegion(countryCode: string): boolean {
  return BETA_COUNTRIES.has(countryCode.toUpperCase());
}
