// Phone numbers in the E.164 form Supabase Auth expects: "+", country code,
// then the number, digits only.
export function toE164(countryCode: string, number: string): string | null {
  const country = countryCode.replace(/\D/g, '');
  const local = number.replace(/\D/g, '').replace(/^0+/, ''); // drop a trunk prefix such as UK "07…"
  const digits = country + local;
  // E.164 allows at most 15 digits; anything under 8 cannot be a full number.
  if (!country || digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}
