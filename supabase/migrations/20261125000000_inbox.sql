-- schemas/14_inbox.sql
-- The signed-in member's connections as the app lists them: requests both
-- ways, conversations, and conversations that ended, each with the other
-- member's name, age and photo, the latest message and the unread count.
-- Most recent activity first. Declined requests and anyone blocked either way
-- are left out.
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
    "unread" int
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
        coalesce(u.unread, 0)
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
    where auth.uid() in (c.requester_id, c.recipient_id)
      and c.status <> 'declined'
      and not public.is_blocked(c.requester_id, c.recipient_id)
    order by coalesce(m.created_at, c.responded_at, c.created_at) desc;
$$;

revoke execute on function "get_connections"() from public, anon;
