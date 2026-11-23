create table "questionnaire_responses" (
    "id" uuid primary key default gen_random_uuid(),
    "email" text,
    "age_range" text not null,
    "gender" text not null,
    "how_met" text not null,
    "feedback" text not null,
    "created_at" timestamptz not null default now()
);

alter table "questionnaire_responses" enable row level security;
