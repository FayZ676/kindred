create type "report_reason" as enum ('fake_profile', 'inappropriate', 'harassment', 'scam', 'underage', 'other');

-- A member's report about another member, for the team to review in the
-- Supabase dashboard. Members file reports only through report_member() and
-- cannot read them back. Both sides are kept as nulls if either deletes their
-- account, and the reported message is copied in, so the evidence outlives
-- the conversation.
create table "reports" (
    "id" uuid primary key default gen_random_uuid(),
    "created_at" timestamptz not null default now(),
    "reporter_id" uuid references auth.users ("id") on delete set null,
    "reported_id" uuid references auth.users ("id") on delete set null,
    "reason" "report_reason" not null,
    "details" text check (char_length(trim("details")) between 1 and 2000),
    -- No foreign key: the message is deleted with its conversation, and its
    -- body is copied here for that reason.
    "message_id" uuid,
    "message_body" text,
    -- For a voice message, its recording. delete-account leaves reported
    -- recordings in place.
    "message_audio_path" text,
    -- Filled in by the team.
    "reviewed_at" timestamptz,
    "resolution" text,
    check ("reason" <> 'other' or "details" is not null)
);

create index "reports_reported_idx" on "reports" ("reported_id");

alter table "reports" enable row level security;

-- Report a member, optionally pointing at one of their messages, and block
-- them in the same step: after reporting someone, a member never sees them
-- again. Works on anyone the member can see or has already blocked, so
-- blocking first and reporting after is fine.
create function "report_member"(
    "member_id" uuid,
    "reason" "report_reason",
    "details" text default null,
    "message_id" uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    reported_message public.messages;
begin
    if report_member.member_id = auth.uid() then
        raise exception 'You cannot report yourself';
    end if;

    if not (
        public.can_view_profile(report_member.member_id)
        or exists (
            select 1 from public.blocks b
            where b.blocker_id = auth.uid() and b.blocked_id = report_member.member_id
        )
    ) then
        raise exception 'That member is not one you can report';
    end if;

    if report_member.message_id is not null then
        select m.* into reported_message
        from public.messages m
        join public.connections c on c.id = m.connection_id
        where m.id = report_member.message_id
          and m.sender_id = report_member.member_id
          and auth.uid() in (c.requester_id, c.recipient_id);

        if not found then
            raise exception 'That message is not one of theirs to you';
        end if;
    end if;

    insert into public.reports (reporter_id, reported_id, reason, details, message_id, message_body, message_audio_path)
    values (
        auth.uid(),
        report_member.member_id,
        report_member.reason,
        nullif(trim(report_member.details), ''),
        reported_message.id,
        reported_message.body,
        reported_message.audio_path
    );

    insert into public.blocks (blocker_id, blocked_id)
    values (auth.uid(), report_member.member_id)
    on conflict do nothing;
end;
$$;

revoke execute on function "report_member"(uuid, "report_reason", text, uuid) from public, anon;
