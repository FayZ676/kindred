// During the beta Kindred is only in the US and Canada, so every number is a
// North American one: +1 and ten digits.

// Area codes that share +1 but belong to other countries, mostly in the
// Caribbean, plus 456 and 900 (international inbound and premium rate). US
// territories (Puerto Rico, the US Virgin Islands, Guam…) count as the US.
// The server refuses the same list in public.hook_before_user_created.
const OUTSIDE_AREA_CODES = new Set([
  '242', '246', '264', '268', '284', '345', '441', '456', '473', '649', '658', '664', '721',
  '758', '767', '784', '809', '829', '849', '868', '869', '876', '900',
]);

export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'incomplete' | 'outside' };

// Reads what the member typed: with or without +1 or a leading 1, with any
// spaces, dashes or brackets.
export function checkPhone(input: string): PhoneCheck {
  const typed = input.trim();
  let digits = typed.replace(/\D/g, '');
  if (typed.startsWith('+')) {
    if (!digits.startsWith('1')) return { ok: false, reason: 'outside' };
    digits = digits.slice(1);
  } else if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }

  // A North American number is ten digits, and no area code starts with 0 or 1.
  if (digits.length !== 10 || /^[01]/.test(digits)) return { ok: false, reason: 'incomplete' };
  if (OUTSIDE_AREA_CODES.has(digits.slice(0, 3))) return { ok: false, reason: 'outside' };
  return { ok: true, e164: `+1${digits}` };
}
