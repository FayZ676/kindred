// Kindred membership through the App Store and Google Play, by way of
// RevenueCat. Prices, plans (monthly, yearly) and the free trial all live in
// App Store Connect, Play Console and RevenueCat's "current" offering; the app
// shows whatever is there, so they change without an app update.
//
// Whether someone is a member is the server's call (the memberships table,
// kept in step by the sync-membership and revenuecat-webhook functions), not
// this module's: after a purchase or restore, the app asks the server to
// sync and then reloads the member.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PACKAGE_TYPE,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';

import { supabase } from '@/lib/supabase';

const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

// False on the web, and in builds made without a RevenueCat key.
export const purchasesAvailable = !!apiKey;

let configuredFor: string | null = null;

// Ties purchases on this device to the signed-in member, whose Supabase user
// id is their RevenueCat app user id (what the server syncs by).
export async function identify(userId: string) {
  if (!apiKey || configuredFor === userId) return;
  if (configuredFor === null) {
    Purchases.configure({ apiKey, appUserID: userId });
  } else {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
}

export function usePurchasesIdentity(userId: string | undefined) {
  useEffect(() => {
    if (userId) identify(userId).catch((e) => console.warn('RevenueCat sign-in failed', e));
  }, [userId]);
}

export type Plan = {
  id: string;
  name: string; // "Yearly"
  price: string; // "$59.99/year"
  monthlyPrice: string | null; // "$5.00/month", for plans longer than a month
  trial: string | null; // "1-week free trial", if this member can still have one
  package: PurchasesPackage;
};

const PLAN_NAMES: Partial<Record<PACKAGE_TYPE, [name: string, per: string]>> = {
  [PACKAGE_TYPE.ANNUAL]: ['Yearly', 'year'],
  [PACKAGE_TYPE.SIX_MONTH]: ['6 months', '6 months'],
  [PACKAGE_TYPE.THREE_MONTH]: ['3 months', '3 months'],
  [PACKAGE_TYPE.TWO_MONTH]: ['2 months', '2 months'],
  [PACKAGE_TYPE.MONTHLY]: ['Monthly', 'month'],
  [PACKAGE_TYPE.WEEKLY]: ['Weekly', 'week'],
};

// The plans on offer to the signed-in member. Not loaded where membership
// can't be bought (see purchasesAvailable).
export function usePlans(userId: string | undefined) {
  return useQuery({
    queryKey: ['plans', userId],
    queryFn: async () => {
      await identify(userId!);
      return getPlans();
    },
    enabled: purchasesAvailable && !!userId,
  });
}

// The plans in RevenueCat's current offering, in the order set there.
async function getPlans(): Promise<Plan[]> {
  const offering = (await Purchases.getOfferings()).current;
  const packages = offering?.availablePackages ?? [];
  const eligibility = await trialEligibility(packages);

  return packages.map((pkg) => {
    const product = pkg.product;
    const [name, per] = PLAN_NAMES[pkg.packageType] ?? [product.title, null];
    const intro = product.introPrice;
    const hasTrial = intro?.price === 0 && eligibility[product.identifier] !== false;
    return {
      id: pkg.identifier,
      name,
      price: per ? `${product.priceString}/${per}` : product.priceString,
      monthlyPrice:
        pkg.packageType !== PACKAGE_TYPE.MONTHLY && product.pricePerMonthString
          ? `${product.pricePerMonthString}/month`
          : null,
      trial: hasTrial ? `${intro.periodNumberOfUnits}-${intro.periodUnit.toLowerCase()} free trial` : null,
      package: pkg,
    };
  });
}

// Apple offers a trial once per Apple ID; RevenueCat can tell us up front.
// Google only lists offers the member is eligible for, so there's nothing to
// check there. Unknown counts as eligible: the store's own sheet has the
// final say on what is charged.
async function trialEligibility(packages: PurchasesPackage[]): Promise<Record<string, boolean>> {
  if (Platform.OS !== 'ios' || packages.length === 0) return {};
  const ids = packages.map((p) => p.product.identifier);
  const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
  return Object.fromEntries(
    ids.map((id) => [id, result[id]?.status !== INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE]),
  );
}

// Shows the store's purchase sheet. False if the member backed out.
export async function purchase(plan: Plan): Promise<boolean> {
  try {
    await Purchases.purchasePackage(plan.package);
  } catch (e) {
    if ((e as PurchasesError).code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false;
    throw e;
  }
  return true;
}

// For a member on a new phone, or who reinstalled.
export async function restore() {
  await Purchases.restorePurchases();
}

// Asks the server to bring the member's membership up to date with
// RevenueCat now, rather than waiting for the webhook. True if they are a member.
export async function syncMembership(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke<{ member: boolean }>('sync-membership', {
    method: 'POST',
  });
  if (error) throw error;
  return !!data?.member;
}

// The store's own page for changing plan or cancelling.
export async function manageSubscription() {
  await Purchases.showManageSubscriptions();
}

export const storeName = Platform.OS === 'android' ? 'Google Play' : 'App Store';
