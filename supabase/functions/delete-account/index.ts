// Permanently deletes the signed-in member's account: their photos first, then
// the auth user, which cascades to the profile, answers, blocks, connections
// and the messages in those connections.
//
// This is an Edge Function rather than SQL because Storage refuses to delete
// files from SQL. Store subscriptions are separate; the app must tell members
// to cancel those themselves.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const PHOTO_BUCKET = "profile-photos";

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

  // Remove photos before the account: afterwards nothing would tie them to anyone.
  const photos = admin.storage.from(PHOTO_BUCKET);
  while (true) {
    const { data: files, error: listError } = await photos.list(user.id, { limit: 100 });
    if (listError) {
      console.error("Listing photos failed:", listError);
      return json({ error: "Failed to delete photos" }, 500);
    }
    if (files.length === 0) break;

    const { error: removeError } = await photos.remove(files.map((f) => `${user.id}/${f.name}`));
    if (removeError) {
      console.error("Removing photos failed:", removeError);
      return json({ error: "Failed to delete photos" }, 500);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("Deleting user failed:", deleteError);
    return json({ error: "Failed to delete account" }, 500);
  }

  return json({ ok: true });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
