-- A message within an accepted connection. History stays readable after the
-- pair parts ways or blocks, but no new messages can be sent.
create table "messages" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "connection_id" uuid not null references "connections" ("id") on delete cascade,
    "sender_id" uuid not null references "profiles" ("id") on delete cascade,
    "body" text not null check (char_length(trim("body")) between 1 and 4000)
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
