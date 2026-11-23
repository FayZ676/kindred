-- Profile photos live in a private bucket, one folder per member:
-- profile-photos/<member id>/<file>. The app reads them through signed URLs,
-- which Storage only issues to members allowed to see that profile.
insert into storage.buckets ("id", "name", "public", "file_size_limit", "allowed_mime_types")
values (
    'profile-photos', 'profile-photos', false, 5242880, -- 5 MiB
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
);

create policy "Members upload photos to their own folder" on storage.objects
    for insert to authenticated
    with check (
        "bucket_id" = 'profile-photos'
        and (storage.foldername("name"))[1] = (select auth.uid())::text
    );

create policy "Members replace their own photos" on storage.objects
    for update to authenticated
    using ("bucket_id" = 'profile-photos' and "owner_id" = (select auth.uid())::text)
    with check (
        "bucket_id" = 'profile-photos'
        and (storage.foldername("name"))[1] = (select auth.uid())::text
    );

create policy "Members delete their own photos" on storage.objects
    for delete to authenticated
    using ("bucket_id" = 'profile-photos' and "owner_id" = (select auth.uid())::text);

create policy "Members see photos of profiles they can see" on storage.objects
    for select to authenticated
    using ("bucket_id" = 'profile-photos' and public.can_view_profile("owner_id"::uuid));
