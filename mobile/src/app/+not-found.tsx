import { Redirect } from 'expo-router';

import { useMember } from '@/lib/member';
import { currentStep } from '@/lib/onboarding';
import { useSession } from '@/lib/session';

// Any address that matches nothing the member may see right now, starting
// with "/" itself before sign-in or onboarding is done (Matches lives there,
// behind the guards in _layout.tsx), and stale links such as a notification
// tapped after signing out. Send them to where they belong instead.
export default function NotFound() {
  const { session } = useSession();
  const { profile, answerCount } = useMember();

  if (!session) return <Redirect href="/sign-in" />;
  if (currentStep(session.user, profile, answerCount)) return <Redirect href="/onboarding" />;
  return <Redirect href="/" />;
}
