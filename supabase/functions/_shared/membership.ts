// Brings one member's row in `memberships` up to date with RevenueCat.
//
// Both callers end here: the app right after a purchase or restore
// (sync-membership), and RevenueCat's webhook whenever a subscription changes
// (revenuecat-webhook). Rather than trust what either says, this asks
// RevenueCat's REST API for the member's current state, as RevenueCat
// recommends, so out-of-order or repeated events can't leave a wrong answer.
//
// The app logs members in to RevenueCat with their Supabase user id, so
// RevenueCat's app user id and `memberships.member_id` are the same.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";

// The RevenueCat entitlement that is Kindred membership.
const ENTITLEMENT = "member";

type Entitlement = {
  expires_date: string | null;
  grace_period_expires_date: string | null;
  product_identifier: string;
};

type Subscription = {
  period_type?: string;
  store?: string;
  unsubscribe_detected_at?: string | null;
};

type Subscriber = {
  entitlements: Record<string, Entitlement | undefined>;
  subscriptions: Record<string, Subscription | undefined>;
};

export type Membership = { member: boolean; expires_at: string | null; is_trial: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// RevenueCat ids that could be Kindred members. Anonymous ids
// ($RCAnonymousID:…) and the dashboard's test events are never members.
export function isMemberId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

export async function syncMembership(admin: SupabaseClient, memberId: string): Promise<Membership> {
  const subscriber = await fetchSubscriber(memberId);
  const entitlement = subscriber.entitlements[ENTITLEMENT];

  if (!entitlement) {
    const { error } = await admin.from("memberships").delete().eq("member_id", memberId);
    if (error) throw error;
    return { member: false, expires_at: null, is_trial: false };
  }

  // A billing problem the store is still retrying keeps access until the
  // grace period ends.
  const expiresAt = later(entitlement.expires_date, entitlement.grace_period_expires_date);
  const subscription = subscriber.subscriptions[entitlement.product_identifier];
  const row = {
    member_id: memberId,
    expires_at: expiresAt,
    is_trial: subscription?.period_type?.toLowerCase() === "trial",
    will_renew: !subscription?.unsubscribe_detected_at,
    store: subscription?.store?.toLowerCase() ?? null,
    product_id: entitlement.product_identifier,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin.from("memberships").upsert(row);
  // The account was deleted: nothing left to keep in step.
  if (error?.code === "23503") return { member: false, expires_at: null, is_trial: false };
  if (error) throw error;

  return {
    member: expiresAt === null || new Date(expiresAt) > new Date(),
    expires_at: expiresAt,
    is_trial: row.is_trial,
  };
}

async function fetchSubscriber(appUserId: string): Promise<Subscriber> {
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
    { headers: { Authorization: `Bearer ${Deno.env.get("REVENUECAT_SECRET_KEY")}` } },
  );
  if (!response.ok) {
    throw new Error(`RevenueCat answered ${response.status}: ${await response.text()}`);
  }
  const { subscriber } = await response.json();
  return subscriber;
}

// The later of two expiry dates, where null means never.
function later(a: string | null, b: string | null): string | null {
  if (a === null) return null;
  if (b === null) return a;
  return new Date(a) > new Date(b) ? a : b;
}
