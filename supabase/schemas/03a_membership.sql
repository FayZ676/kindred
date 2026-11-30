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
