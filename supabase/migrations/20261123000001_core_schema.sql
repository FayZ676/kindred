-- schemas/03_profiles.sql
create extension if not exists "postgis" with schema "extensions";

create type "gender" as enum ('male', 'female');

-- Whether every path sits in the member's own folder of the profile-photos
-- bucket ("<member id>/..."), so no one can show another member's photos.
create function "in_own_photo_folder"("member" uuid, "paths" text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
    select coalesce(bool_and(starts_with(p, member::text || '/')), true)
    from unnest(paths) as p;
$$;

-- One row per member, keyed to their auth account. Created during onboarding.
-- Other members never read this table directly: they see a profile_card
-- (see 07_matching.sql), which shows age instead of birthday and
-- distance instead of location.
create table "profiles" (
    "id" uuid primary key references auth.users ("id") on delete cascade,
    "created_at" timestamptz not null default now(),
    "name" text not null check (char_length("name") between 1 and 50),
    -- Members must be at least 18.
    "birthday" date not null check (extract(year from age("birthday")) >= 18),
    "gender" "gender" not null,
    "location" extensions.geography(point, 4326) not null,
    "about" text not null default '' check (char_length("about") <= 1000),
    -- Storage paths in the profile-photos bucket (see 09_photos.sql).
    -- The profile photo is required to appear in matches; up to three more.
    "profile_photo_path" text check ("in_own_photo_folder"("id", array["profile_photo_path"])),
    "photo_paths" text[] not null default '{}' check (
        cardinality("photo_paths") <= 3 and "in_own_photo_folder"("id", "photo_paths")
    ),
    -- Inactive members neither see matches nor appear in anyone else's.
    "is_active" boolean not null default true,

    -- Who this member wants to see among their matches.
    -- Age window, inclusive. No default: onboarding asks for it.
    "seeking_min_age" int not null check ("seeking_min_age" >= 18),
    "seeking_max_age" int not null,
    -- Null means anywhere: long-distance relationships are common in the community.
    "seeking_max_distance_km" int check ("seeking_max_distance_km" > 0),
    check ("seeking_min_age" <= "seeking_max_age")
);

create index "profiles_location_idx" on "profiles" using gist ("location");

alter table "profiles" enable row level security;

create policy "Members read their own profile" on "profiles"
    for select to authenticated using ("id" = (select auth.uid()));

create policy "Members create their own profile" on "profiles"
    for insert to authenticated with check ("id" = (select auth.uid()));

create policy "Members update their own profile" on "profiles"
    for update to authenticated
    using ("id" = (select auth.uid()))
    with check ("id" = (select auth.uid()));

-- schemas/04_questions.sql
create type "question_category" as enum ('faith', 'family', 'life_goals', 'partnership');

-- The profile questions on faith, family, life goals and partnership.
-- Curated by the team; members only read them.
create table "questions" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "prompt" text not null,
    "category" "question_category" not null,
    "sort_order" int not null default 0,
    "is_active" boolean not null default true
);

alter table "questions" enable row level security;

create policy "Members read questions" on "questions"
    for select to authenticated using (true);

-- A member's answer to one question. Others see answers through profile_card.
create table "profile_answers" (
    "profile_id" uuid not null references "profiles" ("id") on delete cascade,
    "question_id" uuid not null references "questions" ("id") on delete restrict,
    "answer" text not null check (char_length("answer") between 1 and 1000),
    primary key ("profile_id", "question_id")
);

alter table "profile_answers" enable row level security;

create policy "Members manage their own answers" on "profile_answers"
    for all to authenticated
    using ("profile_id" = (select auth.uid()))
    with check ("profile_id" = (select auth.uid()));

-- schemas/05_connections.sql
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
-- in it, it is accepted, and neither member has blocked the other.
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
    );
$$;

revoke execute on function "can_message"(uuid) from public, anon;

-- schemas/06_messages.sql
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

-- schemas/07_matching.sql
-- What one member sees of another: age rather than birthday, rounded distance
-- rather than location, and their answers to active questions.
create type "profile_card" as (
    "id" uuid,
    "name" text,
    "age" int,
    "about" text,
    "profile_photo" text, -- storage path; the app turns paths into signed URLs
    "photos" text[],
    "distance_km" int,
    "answers" jsonb -- [{question_id, category, prompt, answer}] in question order
);

-- The members `viewer` can be matched with, nearest first: active, of the
-- other gender, within the viewer's age window and distance (if any), not
-- blocked either way, and with no connection between them yet.
-- Both must have a profile photo and have confirmed their email and phone.
-- Every connection starts
-- here, and confirmations are never revoked, so this one check covers
-- requests, responses and messages too.
create function "matches_for"("viewer" uuid)
returns table ("profile_id" uuid, "distance_m" float8)
language sql
stable
security definer
set search_path = ''
as $$
    select t.id, extensions.st_distance(v.location, t.location)
    from public.profiles v
    join public.profiles t
      on t.id <> v.id
     and t.is_active
     and t.gender <> v.gender
     and extract(year from age(t.birthday)) between v.seeking_min_age and v.seeking_max_age
     and (
         v.seeking_max_distance_km is null
         or extensions.st_dwithin(v.location, t.location, v.seeking_max_distance_km * 1000)
     )
    join auth.users vu on vu.id = v.id
    join auth.users tu on tu.id = t.id
    where v.id = viewer
      and v.is_active
      and v.profile_photo_path is not null and t.profile_photo_path is not null
      and vu.email_confirmed_at is not null and vu.phone_confirmed_at is not null
      and tu.email_confirmed_at is not null and tu.phone_confirmed_at is not null
      and not public.is_blocked(v.id, t.id)
      and not exists (
          select 1 from public.connections c
          where least(c.requester_id, c.recipient_id) = least(v.id, t.id)
            and greatest(c.requester_id, c.recipient_id) = greatest(v.id, t.id)
      )
    order by 2;
$$;

create function "profile_card_for"("viewer" uuid, "target" uuid)
returns "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select row(
        t.id,
        t.name,
        extract(year from age(t.birthday))::int,
        t.about,
        t.profile_photo_path,
        t.photo_paths,
        round(extensions.st_distance(v.location, t.location) / 1000)::int,
        coalesce((
            select jsonb_agg(jsonb_build_object(
                'question_id', q.id,
                'category', q.category,
                'prompt', q.prompt,
                'answer', a.answer
            ) order by q.sort_order)
            from public.profile_answers a
            join public.questions q on q.id = a.question_id
            where a.profile_id = t.id and q.is_active
        ), '[]'::jsonb)
    )::public.profile_card
    from public.profiles v, public.profiles t
    where v.id = viewer and t.id = target;
$$;

-- Internal building blocks; members reach them only through the functions below.
revoke execute on function "matches_for"(uuid) from public, anon, authenticated;
revoke execute on function "profile_card_for"(uuid, uuid) from public, anon, authenticated;

-- Everyone the signed-in member can be matched with, nearest first.
-- Paginate with .range() from the client.
create function "get_matches"()
returns setof "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select (public.profile_card_for(auth.uid(), m.profile_id)).*
    from public.matches_for(auth.uid()) m
    order by m.distance_m;
$$;

-- Whether the signed-in member may see this member's profile and photos:
-- themselves, a current match, or anyone they share a connection with (so
-- history survives parting ways). Never when either has blocked the other.
create function "can_view_profile"("profile_id" uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select can_view_profile.profile_id = auth.uid()
        or (
            not public.is_blocked(auth.uid(), can_view_profile.profile_id)
            and (
                exists (select 1 from public.matches_for(auth.uid()) m where m.profile_id = can_view_profile.profile_id)
                or exists (
                    select 1 from public.connections c
                    where (c.requester_id = auth.uid() and c.recipient_id = can_view_profile.profile_id)
                       or (c.recipient_id = auth.uid() and c.requester_id = can_view_profile.profile_id)
                )
            )
        );
$$;

-- One member's card, if the signed-in member may see it; null otherwise.
create function "get_profile"("profile_id" uuid)
returns "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select public.profile_card_for(auth.uid(), get_profile.profile_id)
    where public.can_view_profile(get_profile.profile_id);
$$;

revoke execute on function "get_matches"() from public, anon;
revoke execute on function "can_view_profile"(uuid) from public, anon;
revoke execute on function "get_profile"(uuid) from public, anon;

-- schemas/08_connection_actions.sql
-- The only ways a connection changes. Each acts as the signed-in member and
-- raises an error, rather than returning nothing, when the action isn't allowed.

-- Ask a current match to connect.
create function "request_connection"("recipient_id" uuid)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if not exists (
        select 1 from public.matches_for(auth.uid()) m
        where m.profile_id = request_connection.recipient_id
    ) then
        raise exception 'That member is not one of your matches';
    end if;

    insert into public.connections (requester_id, recipient_id)
    values (auth.uid(), request_connection.recipient_id)
    returning * into result;
    return result;
end;
$$;

-- Accept or decline a pending request sent to the signed-in member.
create function "respond_to_connection"("connection_id" uuid, "accept" boolean)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    update public.connections
    set status = case when accept then 'accepted' else 'declined' end::public.connection_status,
        responded_at = now()
    where id = respond_to_connection.connection_id
      and recipient_id = auth.uid()
      and status = 'pending'
    returning * into result;

    if not found then
        raise exception 'No pending request to respond to';
    end if;
    return result;
end;
$$;

-- End an accepted connection, leaving a note for the other member.
-- The conversation stays readable but closes to new messages.
create function "part_ways"("connection_id" uuid, "note" text)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if coalesce(trim(note), '') = '' then
        raise exception 'Parting ways needs a note';
    end if;

    update public.connections
    set status = 'parted',
        parted_by = auth.uid(),
        parted_at = now(),
        parting_note = trim(note)
    where id = part_ways.connection_id
      and auth.uid() in (requester_id, recipient_id)
      and status = 'accepted'
    returning * into result;

    if not found then
        raise exception 'No accepted connection to part ways with';
    end if;
    return result;
end;
$$;

revoke execute on function "request_connection"(uuid) from public, anon;
revoke execute on function "respond_to_connection"(uuid, boolean) from public, anon;
revoke execute on function "part_ways"(uuid, text) from public, anon;

-- schemas/09_photos.sql
-- Profile photos live in a private bucket, one folder per member:
-- profile-photos/<member id>/<file>. The app reads them through signed URLs,
-- which Storage only issues to members allowed to see that profile.
insert into storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types")
values (
    'profile-photos', 'profile-photos', false, 5242880, -- 5 MiB
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
);

create policy "Members upload photos to their own folder" on storage.objects
    for insert to authenticated
    with check (
        "bucket_id" = 'profile-photos'
        and (storage.foldername("name"))[1] = (select auth.uid())::text
    );

create policy "Members replace their own photos" on storage.objects
    for update to authenticated
    using ("bucket_id" = 'profile-photos' and "owner_id" = (select auth.uid())::text)
    with check (
        "bucket_id" = 'profile-photos'
        and (storage.foldername("name"))[1] = (select auth.uid())::text
    );

create policy "Members delete their own photos" on storage.objects
    for delete to authenticated
    using ("bucket_id" = 'profile-photos' and "owner_id" = (select auth.uid())::text);

create policy "Members see photos of profiles they can see" on storage.objects
    for select to authenticated
    using ("bucket_id" = 'profile-photos' and public.can_view_profile("owner_id"::uuid));

-- schemas/10_feedback.sql
create type "feedback_kind" as enum ('bug', 'idea', 'other');

-- What members tell the team from inside the app. Tied to the account rather
-- than the profile, so members can send it before finishing onboarding.
-- Kept (anonymised) if the member later deletes their account.
-- The team reads it in the Supabase dashboard; members see only their own.
create table "feedback" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "member_id" uuid default auth.uid() references auth.users ("id") on delete set null,
    "kind" "feedback_kind" not null,
    "body" text not null check (char_length(trim("body")) between 1 and 5000),
    -- Filled in by the app, to make bug reports reproducible.
    "platform" text, -- ios, android or web
    "app_version" text
);

alter table "feedback" enable row level security;

create policy "Members send feedback as themselves" on "feedback"
    for insert to authenticated with check ("member_id" = (select auth.uid()));

create policy "Members read their own feedback" on "feedback"
    for select to authenticated using ("member_id" = (select auth.uid()));

