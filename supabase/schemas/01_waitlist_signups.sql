create table "waitlist_signups" (
    "id" uuid primary key default gen_random_uuid(),
    "email" text not null,
    "created_at" timestamptz not null default now()
);

alter table "waitlist_signups" enable row level security;
