// Called by the app right after a purchase or a restore, so the member's
// access doesn't wait for RevenueCat's webhook. Updates the signed-in
// member's row in `memberships` and returns it.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

import { syncMembership } from "../_shared/membership.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
  const { data: { user }, error: authError } = await admin.auth.getUser(token);
  if (authError || !user) {
    return json({ error: "Not signed in" }, 401);
  }

  try {
    return json(await syncMembership(admin, user.id));
  } catch (error) {
    console.error("Syncing membership failed:", error);
    return json({ error: "Failed to check membership" }, 502);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
