// Phone numbers in the E.164 form Supabase Auth expects: "+", country code,
// then the number, digits only.
export function toE164(countryCode: string, number: string): string | null {
  // A full international number typed into the number field wins.
  if (number.trim().startsWith('+')) {
    const digits = number.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }

  const country = countryCode.replace(/\D/g, '');
  let local = number.replace(/\D/g, '');
  // US and Canadian numbers are often typed with their leading 1 (or a
  // trunk prefix elsewhere, such as UK "07…"); the country code already says it.
  if (country === '1' && local.length === 11 && local.startsWith('1')) local = local.slice(1);
  local = local.replace(/^0+/, '');

  const digits = country + local;
  // E.164 allows at most 15 digits; anything under 8 cannot be a full number.
  if (!country || digits.length < 8 || digits.length > 15) return null;
  // A North American number is always ten digits after the 1.
  if (country === '1' && local.length !== 10) return null;
  return `+${digits}`;
}
