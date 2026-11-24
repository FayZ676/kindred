-- Notifications name the Android channel the app creates (schemas/13_push.sql).
-- Send one notification to every device of `member`. `data.type` tells the
-- app where to go when it is tapped. A failure to queue is logged rather than
-- raised: a missed notification must never stop a message being sent.
create or replace function "notify_member"("member" uuid, "title" text, "body" text, "data" jsonb, "badge" int default null)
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

