-- Voice message recordings live in a private bucket, one folder per
-- conversation and sender: voice-messages/<connection id>/<sender id>/<file>.
-- Only the two members of the conversation can play them, through signed URLs,
-- and only while they could send a message there can they add one. Like the
-- messages themselves, recordings stay playable after the pair parts ways or
-- blocks.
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
