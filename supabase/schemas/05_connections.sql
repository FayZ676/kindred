create type "connection_status" as enum ('pending', 'accepted', 'declined', 'parted');

-- The relationship between two members, from request to (perhaps) parting ways.
-- An accepted connection is also the conversation: messages belong to it.
-- A pair has at most one connection ever, so a declined or parted pair is not
-- suggested to each other again.
-- Changed only through the functions in 08_connection_actions.sql.
create table "connections" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "requester_id" uuid not null references "profiles" ("id") on delete cascade,
    "recipient_id" uuid not null references "profiles" ("id") on delete cascade,
    "status" "connection_status" not null default 'pending',
    "responded_at" timestamptz,
    -- Parting ways always comes with a note to the other member.
    "parted_by" uuid references "profiles" ("id") on delete set null,
    "parted_at" timestamptz,
    "parting_note" text check (char_length(trim("parting_note")) between 1 and 2000),
    check ("requester_id" <> "recipient_id"),
    check (("status" = 'parted') = ("parted_at" is not null and "parting_note" is not null))
);

create unique index "connections_pair_idx" on "connections" (
    least("requester_id", "recipient_id"),
    greatest("requester_id", "recipient_id")
);
create index "connections_recipient_idx" on "connections" ("recipient_id");

alter table "connections" enable row level security;

create policy "Members read their own connections" on "connections"
    for select to authenticated
    using ((select auth.uid()) in ("requester_id", "recipient_id"));

-- Deliver new and answered requests to the app in real time (still filtered
-- by the read policy).
alter publication "supabase_realtime" add table "connections";

-- A block hides two members from each other and stops messages between them,
-- in both directions. Only the blocker can see or lift it.
create table "blocks" (
    "blocker_id" uuid not null references "profiles" ("id") on delete cascade,
    "blocked_id" uuid not null references "profiles" ("id") on delete cascade,
    "created_at" timestamptz not null default now(),
    primary key ("blocker_id", "blocked_id"),
    check ("blocker_id" <> "blocked_id")
);

create index "blocks_blocked_idx" on "blocks" ("blocked_id");

alter table "blocks" enable row level security;

create policy "Members manage their own blocks" on "blocks"
    for all to authenticated
    using ("blocker_id" = (select auth.uid()))
    with check ("blocker_id" = (select auth.uid()));

-- Whether either member has blocked the other. Security definer because a
-- member cannot read blocks placed on them.
create function "is_blocked"("a" uuid, "b" uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.blocks
        where (blocker_id = a and blocked_id = b)
           or (blocker_id = b and blocked_id = a)
    );
$$;

revoke execute on function "is_blocked"(uuid, uuid) from public, anon, authenticated;

-- Whether the signed-in member can send messages in this connection: they are
-- in it, it is accepted, neither member has blocked the other, and they are
-- still a member (03a_membership.sql).
create function "can_message"("connection_id" uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.connections c
        where c.id = can_message.connection_id
          and c.status = 'accepted'
          and auth.uid() in (c.requester_id, c.recipient_id)
          and not public.is_blocked(c.requester_id, c.recipient_id)
    ) and public.is_member(auth.uid());
$$;

revoke execute on function "can_message"(uuid) from public, anon;
