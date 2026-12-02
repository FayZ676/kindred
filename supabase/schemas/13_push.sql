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
        -- The Android channel the app creates (src/lib/push.ts).
        'channelId', 'default',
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
        case
            when new.body is null then 'Sent a voice message'
            when char_length(new.body) > 140 then left(new.body, 139) || '…'
            else new.body
        end,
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
