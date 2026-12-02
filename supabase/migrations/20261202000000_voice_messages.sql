-- Voice messages (FAI-30).

-- schemas/06_messages.sql
alter table "messages" alter column "body" drop not null;
alter table "messages" add column "audio_path" text;
alter table "messages" add column "audio_duration_ms" int check ("audio_duration_ms" between 1 and 120000);
alter table "messages" add column "audio_levels" smallint[] check (
    array_length("audio_levels", 1) between 1 and 64
    and 0 <= all ("audio_levels") and 100 >= all ("audio_levels")
);
alter table "messages" add constraint "messages_text_or_voice" check (("body" is null) <> ("audio_path" is null));
alter table "messages" add constraint "messages_voice_has_duration" check (("audio_path" is null) = ("audio_duration_ms" is null));
alter table "messages" add constraint "messages_levels_only_for_voice" check ("audio_levels" is null or "audio_path" is not null);
alter table "messages" add constraint "messages_voice_in_own_folder" check (
    "audio_path" is null
    or starts_with("audio_path", "connection_id"::text || '/' || "sender_id"::text || '/')
);

-- schemas/11_reports.sql
alter table "reports" add column "message_audio_path" text;

create or replace function "report_member"(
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

-- schemas/13_push.sql
create or replace function "notify_new_message"()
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

-- schemas/14_inbox.sql
create or replace function "get_connections"()
returns table (
    "connection_id" uuid,
    "status" "connection_status",
    "is_incoming" boolean,
    "requested_at" timestamptz,
    "parted_by_me" boolean,
    "parting_note" text,
    "member_id" uuid,
    "member_name" text,
    "member_age" int,
    "member_photo" text,
    "last_message" text,
    "last_message_at" timestamptz,
    "last_message_mine" boolean,
    "unread" int,
    "blocked_by_me" boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    select
        c.id,
        c.status,
        c.recipient_id = auth.uid(),
        c.created_at,
        coalesce(c.parted_by = auth.uid(), false),
        c.parting_note,
        o.id,
        o.name,
        extract(year from age(o.birthday))::int,
        o.profile_photo_path,
        coalesce(m.body, 'Voice message'),
        m.created_at,
        m.sender_id = auth.uid(),
        coalesce(u.unread, 0),
        mine.blocked
    from public.connections c
    join public.profiles o
      on o.id = case when c.requester_id = auth.uid() then c.recipient_id else c.requester_id end
    left join lateral (
        select mm.body, mm.created_at, mm.sender_id
        from public.messages mm
        where mm.connection_id = c.id
        order by mm.created_at desc
        limit 1
    ) m on true
    left join public.unread_counts_for(auth.uid()) u on u.connection_id = c.id
    cross join lateral (
        select exists (
            select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = o.id
        ) as blocked
    ) mine
    where auth.uid() in (c.requester_id, c.recipient_id)
      and c.status <> 'declined'
      -- Blocked by them: gone for good.
      and not exists (select 1 from public.blocks b where b.blocker_id = o.id and b.blocked_id = auth.uid())
      -- Blocked by me: kept, except requests and anyone I reported.
      and not (
          mine.blocked
          and (
              c.status = 'pending'
              or exists (select 1 from public.reports r where r.reporter_id = auth.uid() and r.reported_id = o.id)
          )
      )
    order by coalesce(m.created_at, c.responded_at, c.created_at) desc;
$$;

-- schemas/17_voice_messages.sql
insert into storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types")
values (
    'voice-messages', 'voice-messages', false, 5242880, -- 5 MiB, well over two minutes of AAC
    array['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac']
);

create policy "Members upload voice messages to conversations they can message in" on storage.objects
    for insert to authenticated
    with check (
        "bucket_id" = 'voice-messages'
        and (storage.foldername("name"))[2] = (select auth.uid())::text
        and exists (
            select 1 from public.connections c
            where c."id"::text = (storage.foldername("name"))[1]
              and public.can_message(c."id")
        )
    );

-- So the app can clean up a recording whose message failed to send.
create policy "Members delete their own voice messages" on storage.objects
    for delete to authenticated
    using ("bucket_id" = 'voice-messages' and "owner_id" = (select auth.uid())::text);

create policy "Members play voice messages in their conversations" on storage.objects
    for select to authenticated
    using (
        "bucket_id" = 'voice-messages'
        and exists (
            select 1 from public.connections c
            where c."id"::text = (storage.foldername("name"))[1]
              and (select auth.uid()) in (c."requester_id", c."recipient_id")
        )
    );
