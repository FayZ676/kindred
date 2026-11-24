import { Redirect } from 'expo-router';

import { useMember } from '@/lib/member';
import { currentStep, stepRoutes } from '@/lib/onboarding';
import { useSession } from '@/lib/session';

// Picks up wherever the member left off.
export default function OnboardingIndex() {
  const { session } = useSession();
  const { profile, answerCount } = useMember();
  const step = session && currentStep(session.user, profile, answerCount);
  return <Redirect href={stepRoutes[step ?? 'email']} />;
}
