create table "waitlist_signups" (
    "id" uuid primary key default gen_random_uuid(),
    "email" text not null,
    -- Set when a member joins from the app; the website's waitlist is in Forminit.
    "country" text,
    "created_at" timestamptz not null default now()
);

alter table "waitlist_signups" enable row level security;
