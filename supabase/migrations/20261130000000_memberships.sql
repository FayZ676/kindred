-- Kindred membership, sold as a store subscription through RevenueCat (see
-- schemas/03a_membership.sql). Matching, accepting requests and sending
-- messages now need membership; reading existing conversations does not.
-- Members already on the hosted project need a membership row to keep using
-- the app.

-- Kindred membership: a subscription bought through the App Store or Google
-- Play, through RevenueCat. Members get it with a free trial, which the stores
-- run; a trial counts as membership.
--
-- One row per member who has (or had, until it lapses) the "member"
-- entitlement in RevenueCat. Only the sync-membership and revenuecat-webhook
-- Edge Functions write it, with the service role, from what RevenueCat
-- reports (supabase/functions/_shared/membership.ts). Members can read their
-- own row but never change it.
create table "memberships" (
    "member_id" uuid primary key references auth.users ("id") on delete cascade,
    -- When access ends unless the store renews it first. Null never ends
    -- (a lifetime purchase, or a membership granted by the team).
    "expires_at" timestamptz,
    "is_trial" boolean not null default false,
    -- False once the member has cancelled: access continues until expires_at.
    "will_renew" boolean not null default true,
    "store" text,
    "product_id" text,
    "updated_at" timestamptz not null default now()
);

alter table "memberships" enable row level security;

create policy "Members read their own membership" on "memberships"
    for select to authenticated
    using ("member_id" = (select auth.uid()));

-- Whether `member` has membership right now. Compares against the clock, so
-- access ends on time even if the store's expiry notice is late.
create function "is_member"("member" uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.memberships m
        where m.member_id = is_member.member
          and (m.expires_at is null or m.expires_at > now())
    );
$$;

-- Internal: whether someone else is a member is no one's business. The app
-- reads the member's own row instead.
revoke execute on function "is_member"(uuid) from public, anon, authenticated;

-- Matches: both members must be members.
create or replace function "matches_for"("viewer" uuid)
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
      and public.is_member(v.id) and public.is_member(t.id)
      and not public.is_blocked(v.id, t.id)
      and not exists (
          select 1 from public.connections c
          where least(c.requester_id, c.recipient_id) = least(v.id, t.id)
            and greatest(c.requester_id, c.recipient_id) = greatest(v.id, t.id)
      )
    order by 2;
$$;

-- Messages: only a member can send.
create or replace function "can_message"("connection_id" uuid)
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

-- Requests: only a member can accept or decline.
create or replace function "respond_to_connection"("connection_id" uuid, "accept" boolean)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if not public.is_member(auth.uid()) then
        raise exception 'Kindred membership has ended';
    end if;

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
