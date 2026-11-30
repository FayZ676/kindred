import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';

// Shown when the member's location is outside the US and Canada. They can
// join the waitlist with the email they verified earlier in onboarding, or go
// back and set a different location (say, if they're travelling).
export default function UnavailableScreen() {
  const { country, countryCode } = useLocalSearchParams<{ country: string; countryCode: string }>();
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setJoining(true);
    setError(null);
    const { error } = await supabase.rpc('join_waitlist', { country: countryCode });
    setJoining(false);
    if (error) {
      setError("Couldn't add you to the waitlist. Try again.");
      return;
    }
    setJoined(true);
  }

  return (
    <FormScreen
      title={country ? `Kindred isn't in ${country} yet` : "Kindred isn't here yet"}
      subtitle="During the beta, Kindred is only available in the US and Canada."
      error={error}
      footer={
        joined ? (
          <Button variant="plain" title="Change location" onPress={() => router.back()} />
        ) : (
          <>
            <Button title="Join the waitlist" onPress={join} loading={joining} />
            <Button variant="plain" title="Change location" onPress={() => router.back()} />
          </>
        )
      }>
      {joined && (
        <ThemedText>You&apos;re on the waitlist. We&apos;ll email you when Kindred opens near you.</ThemedText>
      )}
    </FormScreen>
  );
}
