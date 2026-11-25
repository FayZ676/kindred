-- schemas/15_blocked.sql
-- The members the signed-in member has blocked, newest first, with enough to
-- recognise each one before unblocking: first name, age and profile photo.
-- Nothing flows the other way: a blocked member learns nothing about the
-- blocker. Unblock by deleting the row from blocks (the member's own blocks
-- policy allows it).
create function "get_blocked_members"()
returns table ("member_id" uuid, "name" text, "age" int, "profile_photo" text, "blocked_at" timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
    select b.blocked_id, p.name, extract(year from age(p.birthday))::int, p.profile_photo_path, b.created_at
    from public.blocks b
    join public.profiles p on p.id = b.blocked_id
    where b.blocker_id = auth.uid()
    order by b.created_at desc;
$$;

revoke execute on function "get_blocked_members"() from public, anon;

-- So that list can show their photos. The blocker saw them before blocking;
-- the blocked member still can't see the blocker's.
create policy "Members see photos of members they blocked" on storage.objects
    for select to authenticated
    using (
        "bucket_id" = 'profile-photos'
        and exists (
            select 1 from public.blocks b
            where b.blocker_id = (select auth.uid()) and b.blocked_id = "owner_id"::uuid
        )
    );
