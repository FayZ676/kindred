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
