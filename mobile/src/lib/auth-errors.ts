import type { AuthError } from '@supabase/supabase-js';

// Supabase caps how many texts and emails Kindred sends an hour, which guards
// against a surprise SMS bill. Past the cap it answers 429 with a technical
// message; members see a short, plain one instead.
export function authErrorMessage(error: AuthError): string {
  if (error.status === 429) return 'Busy right now. Try again in a few minutes.';
  return error.message;
}
