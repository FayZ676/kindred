// What a member still has to do before they can use the app. Matching needs a
// confirmed email and phone and a profile photo (see matches_for); answers are
// Kindred's own bar, kept here so it is easy to change.
import type { User } from '@supabase/supabase-js';

import type { OwnProfile } from '@/lib/member';

export const MIN_ANSWERS = 3;

export type OnboardingStep = 'email' | 'details' | 'photos' | 'answers';

export function currentStep(
  user: User,
  profile: OwnProfile | null,
  answerCount: number,
): OnboardingStep | null {
  if (!user.email_confirmed_at) return 'email';
  if (!profile) return 'details';
  if (!profile.profile_photo_path) return 'photos';
  if (answerCount < MIN_ANSWERS) return 'answers';
  return null;
}

// Where each step starts. "details" spans about-you, location and
// preferences, and the profile is only created at the end of it.
export const stepRoutes = {
  email: '/onboarding/email',
  details: '/onboarding/about-you',
  photos: '/onboarding/photos',
  answers: '/onboarding/questions',
} as const;
