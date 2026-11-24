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
