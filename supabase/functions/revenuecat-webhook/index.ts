// RevenueCat calls this whenever a subscription changes: a trial starts, a
// renewal, a cancellation, a billing problem, an expiry, a refund. Each call
// re-reads the affected members from RevenueCat (see _shared/membership.ts),
// so it doesn't matter which event it was, whether it came twice, or in
// what order.
//
// RevenueCat isn't a signed-in member, so supabase/config.toml turns off the
// JWT check for this function. It must send the Authorization header set in
// its webhook settings instead: "Bearer " followed by the
// REVENUECAT_WEBHOOK_SECRET function secret.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

import { isMemberId, syncMembership } from "../_shared/membership.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const secret = Deno.env.get("REVENUECAT_WEBHOOK_SECRET");
  if (!secret || !sameText(req.headers.get("Authorization") ?? "", `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { event } = await req.json();

  // Every id the event names: RevenueCat asks for aliases to be checked too,
  // and a transfer moves a subscription between two members.
  const ids = new Set(
    [
      event?.app_user_id,
      event?.original_app_user_id,
      ...(event?.aliases ?? []),
      ...(event?.transferred_from ?? []),
      ...(event?.transferred_to ?? []),
    ].filter(isMemberId),
  );

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    for (const id of ids) await syncMembership(admin, id);
  } catch (error) {
    // Anything but 200 makes RevenueCat retry, over about the next 80 minutes.
    console.error(`Syncing membership for a ${event?.type} event failed:`, error);
    return new Response("Sync failed", { status: 500 });
  }

  return new Response("OK");
});

// Compares in constant time, so response timing doesn't give the secret away.
function sameText(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
