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
