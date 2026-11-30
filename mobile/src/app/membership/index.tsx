import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMember } from '@/lib/member';
import {
  purchase,
  purchasesAvailable,
  restore,
  storeName,
  syncMembership,
  usePlans,
  type Plan,
} from '@/lib/purchases';
import { useSession } from '@/lib/session';

// The paywall: pick a plan and start the free trial (or, once the trial has
// been used, subscribe). The store's own sheet takes payment and shows the
// final terms. As soon as the server confirms membership, the root navigator
// moves the member into the app.
export default function MembershipScreen() {
  const userId = useSession().session?.user.id;
  const { membership, refresh } = useMember();
  const plansQuery = usePlans(userId);
  const plans = plansQuery.data ?? null;
  // The first plan until the member picks one.
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? plans?.[0]?.id ?? null;
  const [busy, setBusy] = useState<'purchase' | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadError = plansQuery.isError ? "Couldn't load the plans. Check your connection and try again." : null;

  const plan = plans?.find((p) => p.id === selected);

  // After the store says yes, the server checks with RevenueCat and records
  // the membership; refreshing the member then opens the app.
  async function confirmMembership() {
    try {
      if (await syncMembership()) {
        await refresh();
      } else {
        setError(`No current membership found for this ${storeName} account.`);
      }
    } catch {
      setError("Your purchase is safe, but we couldn't confirm it just now. Tap Restore purchases to try again.");
    }
  }

  async function subscribe() {
    if (!plan) return;
    setBusy('purchase');
    setError(null);
    let purchased = false;
    try {
      purchased = await purchase(plan);
    } catch {
      setError("The purchase didn't go through, so you haven't been charged. Please try again.");
    }
    if (purchased) await confirmMembership();
    setBusy(null);
  }

  async function restorePurchases() {
    setBusy('restore');
    setError(null);
    try {
      await restore();
      await confirmMembership();
    } catch {
      setError(`Couldn't reach the ${storeName}. Please try again.`);
    }
    setBusy(null);
  }

  // A row with a past end date means a trial or subscription that has ended.
  const lapsed = membership !== null;
  const title = lapsed ? 'Your membership has ended' : 'Become a member';
  const subtitle = lapsed
    ? 'Renew to see new people and keep your conversations going.'
    : plans?.some((p) => p.trial)
      ? "Start with a free trial. Cancel before it ends and you won't be charged."
      : 'Membership gives you everything in Kindred.';

  return (
    <FormScreen
      title={title}
      subtitle={subtitle}
      error={error ?? loadError}
      footer={
        purchasesAvailable && (
          <>
            <Button
              title={plan?.trial ? 'Start free trial' : 'Subscribe'}
              onPress={subscribe}
              loading={busy === 'purchase'}
              disabled={!plan || busy !== null}
            />
            <Button
              title="Restore purchases"
              variant="plain"
              onPress={restorePurchases}
              loading={busy === 'restore'}
              disabled={busy !== null}
            />
          </>
        )
      }>
      {!purchasesAvailable ? (
        <ThemedText themeColor="textSecondary">
          Membership can&apos;t be bought in this version of the app.
        </ThemedText>
      ) : plans === null ? (
        !loadError && <ActivityIndicator />
      ) : plans.length === 0 ? (
        <ThemedText themeColor="textSecondary">No plans are available right now. Please try again later.</ThemedText>
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel="Plans" style={styles.plans}>
          {plans.map((p) => (
            <PlanOption key={p.id} plan={p} selected={p.id === selected} onSelect={() => setPicked(p.id)} />
          ))}
        </View>
      )}
      {loadError && <Button title="Try again" variant="plain" onPress={() => plansQuery.refetch()} />}
      {plan && (
        <ThemedText type="small" themeColor="textSecondary">
          {plan.trial ? `After the free trial, ${plan.price}` : plan.price}, renewing automatically until you
          cancel. Cancel anytime in your {storeName} settings.
        </ThemedText>
      )}
    </FormScreen>
  );
}

type PlanOptionProps = { plan: Plan; selected: boolean; onSelect: () => void };

function PlanOption({ plan, selected, onSelect }: PlanOptionProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={({ pressed }) => [
        styles.plan,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: selected ? theme.text : 'transparent',
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <View style={styles.planText}>
        <ThemedText type="smallBold">{plan.name}</ThemedText>
        {plan.trial && (
          <ThemedText type="small" themeColor="textSecondary">
            {plan.trial}
          </ThemedText>
        )}
      </View>
      <View style={styles.planPrice}>
        <ThemedText type="smallBold">{plan.price}</ThemedText>
        {plan.monthlyPrice && (
          <ThemedText type="small" themeColor="textSecondary">
            {plan.monthlyPrice}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plans: {
    gap: Spacing.two,
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 2,
  },
  planText: {
    flex: 1,
    gap: Spacing.half,
  },
  planPrice: {
    alignItems: 'flex-end',
    gap: Spacing.half,
  },
});
