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
