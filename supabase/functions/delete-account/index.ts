// Permanently deletes the signed-in member's account: their photos and the
// voice messages in their conversations first, then the auth user, which
// cascades to the profile, answers, blocks, connections and the messages in
// those connections. Voice messages someone reported are kept as evidence,
// like the text of reported messages.
//
// This is an Edge Function rather than SQL because Storage refuses to delete
// files from SQL. Store subscriptions are separate; the app must tell members
// to cancel those themselves.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";

const PHOTO_BUCKET = "profile-photos";
const VOICE_BUCKET = "voice-messages";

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

  const voiceError = await deleteVoiceMessages(admin, user.id);
  if (voiceError) {
    console.error("Removing voice messages failed:", voiceError);
    return json({ error: "Failed to delete voice messages" }, 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("Deleting user failed:", deleteError);
    return json({ error: "Failed to delete account" }, 500);
  }

  return json({ ok: true });
});

// Removes the recordings in every conversation the member is in, from both
// sides: the conversations, and so their messages, go with the account.
async function deleteVoiceMessages(
  admin: SupabaseClient,
  memberId: string,
): Promise<unknown> {
  const { data: connections, error: connectionsError } = await admin
    .from("connections")
    .select("id, requester_id, recipient_id")
    .or(`requester_id.eq.${memberId},recipient_id.eq.${memberId}`);
  if (connectionsError) return connectionsError;

  const { data: reported, error: reportsError } = await admin
    .from("reports")
    .select("message_audio_path")
    .not("message_audio_path", "is", null);
  if (reportsError) return reportsError;
  const keep = new Set(reported.map((r) => r.message_audio_path as string));

  const voice = admin.storage.from(VOICE_BUCKET);
  for (const c of connections) {
    for (const sender of [c.requester_id, c.recipient_id]) {
      const folder = `${c.id}/${sender}`;
      let offset = 0;
      while (true) {
        const { data: files, error: listError } = await voice.list(folder, { limit: 100, offset });
        if (listError) return listError;
        if (files.length === 0) break;
        const paths = files.map((f) => `${folder}/${f.name}`);
        const doomed = paths.filter((p) => !keep.has(p));
        if (doomed.length > 0) {
          const { error: removeError } = await voice.remove(doomed);
          if (removeError) return removeError;
        }
        // Kept files stay in the listing, so step past them.
        offset += paths.length - doomed.length;
      }
    }
  }
  return null;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
