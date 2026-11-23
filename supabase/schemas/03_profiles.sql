create extension if not exists "postgis" with schema "extensions";

create type "gender" as enum ('male', 'female');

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
    "photo_url" text,
    -- Inactive members neither see matches nor appear in anyone else's.
    "is_active" boolean not null default true,

    -- Who this member wants to see among their matches.
    -- Age window, inclusive. No default: onboarding asks for it.
    "seeking_min_age" int not null check ("seeking_min_age" >= 18),
    "seeking_max_age" int not null,
    "seeking_max_distance_km" int not null default 100 check ("seeking_max_distance_km" > 0),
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
