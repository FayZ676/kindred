-- Keep conversations the member blocked in their inbox (schemas/14_inbox.sql).
-- The return type changes, so the function is replaced rather than altered.
drop function "get_connections"();

-- The signed-in member's connections as the app lists them: requests both
-- ways, conversations, and conversations that ended, each with the other
-- member's name, age and photo, the latest message and the unread count.
-- Most recent activity first. Declined requests are left out.
--
-- Blocking works like Messenger on the blocker's side and like a dating app on
-- the other: a conversation the member blocked stays in their inbox (with
-- blocked_by_me, so the app can offer to unblock), unless they also reported
-- that member. The member who was blocked never sees it again.
create function "get_connections"()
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
        m.body,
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

revoke execute on function "get_connections"() from public, anon;
