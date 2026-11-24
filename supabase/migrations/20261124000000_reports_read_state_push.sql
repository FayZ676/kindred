-- Realtime for connections (schemas/05_connections.sql)
-- Deliver new and answered requests to the app in real time (still filtered
-- by the read policy).
alter publication "supabase_realtime" add table "connections";

-- schemas/11_reports.sql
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

    insert into public.reports (reporter_id, reported_id, reason, details, message_id, message_body)
    values (
        auth.uid(),
        report_member.member_id,
        report_member.reason,
        nullif(trim(report_member.details), ''),
        reported_message.id,
        reported_message.body
    );

    insert into public.blocks (blocker_id, blocked_id)
    values (auth.uid(), report_member.member_id)
    on conflict do nothing;
end;
$$;

revoke execute on function "report_member"(uuid, "report_reason", text, uuid) from public, anon;

-- schemas/12_read_state.sql
-- How far each member has read in each conversation. Private to the reader:
-- the other member never learns when their messages were read.
create table "connection_reads" (
    "connection_id" uuid not null references "connections" ("id") on delete cascade,
    "member_id" uuid not null references "profiles" ("id") on delete cascade,
    "last_read_at" timestamptz not null,
    primary key ("connection_id", "member_id")
);

alter table "connection_reads" enable row level security;

create policy "Members read their own read state" on "connection_reads"
    for select to authenticated
    using ("member_id" = (select auth.uid()));

-- Mark a conversation read up to now. Call it when the member opens the
-- conversation and when a message arrives while it is open.
create function "mark_read"("connection_id" uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not exists (
        select 1 from public.connections c
        where c.id = mark_read.connection_id
          and auth.uid() in (c.requester_id, c.recipient_id)
    ) then
        raise exception 'No such conversation';
    end if;

    insert into public.connection_reads (connection_id, member_id, last_read_at)
    values (mark_read.connection_id, auth.uid(), now())
    on conflict on constraint connection_reads_pkey
    do update set last_read_at = greatest(public.connection_reads.last_read_at, excluded.last_read_at);
end;
$$;

-- Messages from the other member that `member` has not read yet, per
-- conversation. Conversations with nothing unread are left out.
create function "unread_counts_for"("member" uuid)
returns table ("connection_id" uuid, "unread" int)
language sql
stable
security definer
set search_path = ''
as $$
    select m.connection_id, count(*)::int
    from public.connections c
    join public.messages m on m.connection_id = c.id
    left join public.connection_reads r on r.connection_id = c.id and r.member_id = member
    where member in (c.requester_id, c.recipient_id)
      and m.sender_id <> member
      and m.created_at > coalesce(r.last_read_at, '-infinity')
    group by m.connection_id;
$$;

revoke execute on function "unread_counts_for"(uuid) from public, anon, authenticated;

-- The signed-in member's unread counts, for the inbox.
create function "get_unread_counts"()
returns table ("connection_id" uuid, "unread" int)
language sql
stable
security definer
set search_path = ''
as $$
    select * from public.unread_counts_for(auth.uid());
$$;

revoke execute on function "mark_read"(uuid) from public, anon;
revoke execute on function "get_unread_counts"() from public, anon;

-- schemas/13_push.sql
-- Push notifications, sent straight from the database to the Expo Push
-- Service through pg_net, so there is no Edge Function or webhook secret to
-- configure. Requests are queued with the transaction and sent once it commits.
create extension if not exists "pg_net" with schema "extensions";

-- The Expo push tokens of each member's devices. A device belongs to whoever
-- signed in on it last.
create table "push_tokens" (
    "token" text primary key check ("token" like 'ExponentPushToken[%]' or "token" like 'ExpoPushToken[%]'),
    "member_id" uuid not null references auth.users ("id") on delete cascade,
    "platform" text not null check ("platform" in ('ios', 'android')),
    "updated_at" timestamptz not null default now()
);

create index "push_tokens_member_idx" on "push_tokens" ("member_id");

alter table "push_tokens" enable row level security;

create policy "Members see their own devices" on "push_tokens"
    for select to authenticated
    using ("member_id" = (select auth.uid()));

-- Call on sign-out, so the device stops receiving the member's notifications.
create policy "Members remove their own devices" on "push_tokens"
    for delete to authenticated
    using ("member_id" = (select auth.uid()));

-- Call after sign-in and whenever Expo hands the app a new token. Moves the
-- device to the signed-in member if someone else used it before.
create function "register_push_token"("token" text, "platform" text)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.push_tokens (token, member_id, platform)
    values (register_push_token.token, auth.uid(), register_push_token.platform)
    on conflict on constraint push_tokens_pkey
    do update set member_id = excluded.member_id, platform = excluded.platform, updated_at = now();
$$;

revoke execute on function "register_push_token"(text, text) from public, anon;

-- Send one notification to every device of `member`. `data.type` tells the
-- app where to go when it is tapped. A failure to queue is logged rather than
-- raised: a missed notification must never stop a message being sent.
create function "notify_member"("member" uuid, "title" text, "body" text, "data" jsonb, "badge" int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    messages jsonb;
begin
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'to', t.token,
        'title', notify_member.title,
        'body', notify_member.body,
        'data', notify_member.data,
        'sound', 'default',
        'badge', notify_member.badge
    )))
    into messages
    from public.push_tokens t
    where t.member_id = notify_member.member;

    if messages is null then
        return;
    end if;

    perform net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        body := messages,
        headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
exception when others then
    raise warning 'Queueing a push notification failed: %', sqlerrm;
end;
$$;

revoke execute on function "notify_member"(uuid, text, text, jsonb, int) from public, anon, authenticated;

-- A new message: tell the other member, with a preview, and set the app badge
-- to their total unread count.
create function "notify_new_message"()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    recipient uuid;
    sender_name text;
begin
    select case when c.requester_id = new.sender_id then c.recipient_id else c.requester_id end
    into recipient
    from public.connections c
    where c.id = new.connection_id;

    select p.name into sender_name from public.profiles p where p.id = new.sender_id;

    perform public.notify_member(
        recipient,
        sender_name,
        case when char_length(new.body) > 140 then left(new.body, 139) || '…' else new.body end,
        jsonb_build_object('type', 'message', 'connection_id', new.connection_id),
        (select coalesce(sum(u.unread), 0)::int from public.unread_counts_for(recipient) u)
    );
    return null;
end;
$$;

create trigger "notify_new_message"
    after insert on "messages"
    for each row execute function "notify_new_message"();

-- A connection changing: a new request goes to the recipient, an acceptance
-- to the requester, and parting ways to the other member. A decline is not
-- announced.
create function "notify_connection_change"()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    actor uuid;
    recipient uuid;
    actor_name text;
    title text;
    body text;
begin
    if tg_op = 'INSERT' then
        actor := new.requester_id;
        recipient := new.recipient_id;
    elsif old.status = 'pending' and new.status = 'accepted' then
        actor := new.recipient_id;
        recipient := new.requester_id;
    elsif old.status = 'accepted' and new.status = 'parted' then
        actor := new.parted_by;
        recipient := case when new.parted_by = new.requester_id then new.recipient_id else new.requester_id end;
    else
        return null;
    end if;

    select p.name into actor_name from public.profiles p where p.id = actor;

    if tg_op = 'INSERT' then
        title := 'New connection request';
        body := actor_name || ' would like to connect with you.';
    elsif new.status = 'accepted' then
        title := 'Request accepted';
        body := actor_name || ' accepted your request. Say hello!';
    else
        title := actor_name || ' has parted ways';
        body := 'They left you a note.';
    end if;

    perform public.notify_member(
        recipient,
        title,
        body,
        jsonb_build_object('type', 'connection_' || new.status, 'connection_id', new.id)
    );
    return null;
end;
$$;

create trigger "notify_connection_change"
    after insert or update of "status" on "connections"
    for each row execute function "notify_connection_change"();
