-- A message within an accepted connection. History stays readable after the
-- pair parts ways or blocks, but no new messages can be sent.
--
-- A message is either text (body) or a voice recording (audio_path and
-- audio_duration_ms, with audio_levels for its waveform), never both. The recording lives in the voice-messages
-- bucket under <connection id>/<sender id>/ (schemas/17_voice_messages.sql).
create table "messages" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "connection_id" uuid not null references "connections" ("id") on delete cascade,
    "sender_id" uuid not null references "profiles" ("id") on delete cascade,
    "body" text check (char_length(trim("body")) between 1 and 4000),
    "audio_path" text,
    -- Up to two minutes.
    "audio_duration_ms" int check ("audio_duration_ms" between 1 and 120000),
    -- The recording's loudness over time, 0 (silence) to 100, for the
    -- waveform in its bubble. Optional: without it the bubble shows dots.
    "audio_levels" smallint[] check (
        array_length("audio_levels", 1) between 1 and 64
        and 0 <= all ("audio_levels") and 100 >= all ("audio_levels")
    ),
    constraint "messages_text_or_voice" check (("body" is null) <> ("audio_path" is null)),
    constraint "messages_voice_has_duration" check (("audio_path" is null) = ("audio_duration_ms" is null)),
    constraint "messages_levels_only_for_voice" check ("audio_levels" is null or "audio_path" is not null),
    constraint "messages_voice_in_own_folder" check (
        "audio_path" is null
        or starts_with("audio_path", "connection_id"::text || '/' || "sender_id"::text || '/')
    )
);

create index "messages_connection_idx" on "messages" ("connection_id", "created_at");

alter table "messages" enable row level security;

create policy "Members read messages in their connections" on "messages"
    for select to authenticated
    using (exists (
        select 1 from "connections" c
        where c."id" = "connection_id"
          and (select auth.uid()) in (c."requester_id", c."recipient_id")
    ));

create policy "Members send messages in accepted connections" on "messages"
    for insert to authenticated
    with check ("sender_id" = (select auth.uid()) and "can_message"("connection_id"));

-- Deliver new messages to the app in real time (still filtered by the read policy).
alter publication "supabase_realtime" add table "messages";

-- Curated content: a quote to open each session, and conversation starters.
-- Managed by the team; members only read them.
create table "quotes" (
    "id" uuid primary key default gen_random_uuid(),
    "body" text not null,
    "source" text,
    "is_active" boolean not null default true
);

alter table "quotes" enable row level security;

create policy "Members read quotes" on "quotes"
    for select to authenticated using (true);

create table "conversation_starters" (
    "id" uuid primary key default gen_random_uuid(),
    "prompt" text not null,
    "is_active" boolean not null default true
);

alter table "conversation_starters" enable row level security;

create policy "Members read conversation starters" on "conversation_starters"
    for select to authenticated using (true);
