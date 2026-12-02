begin;
create extension if not exists pgtap with schema extensions;
select plan(86);

-- Start from no members, whatever seed.sql put in the local database.
delete from auth.users;

-- Sign in as a member for the statements that follow (transaction-local).
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
end $$;

-- The push notifications queued for one device, oldest first.
create function pg_temp.pushes(device text) returns setof jsonb language sql as $$
    select n from net.http_request_queue q, jsonb_array_elements(convert_from(q.body, 'utf8')::jsonb) n
    where q.url = 'https://exp.host/--/api/v2/push/send' and n->>'to' = device
    order by q.id;
$$;
create function pg_temp.last_push(device text) returns jsonb language sql as $$
    select p from pg_temp.pushes(device) p offset (select count(*) - 1 from pg_temp.pushes(device));
$$;

-- Members, all in Austin unless noted. Adam is 30, wants women 25–35 within 50km.
-- Everyone has confirmed their email and phone except Hana (no phone yet),
-- and has a profile photo except Ivy.
insert into auth.users (id, email, email_confirmed_at, phone, phone_confirmed_at)
select id::uuid, email, now(), phone, case when phone is null then null else now() end
from (values
    ('00000000-0000-0000-0000-00000000000a', 'adam@test', '15550000001'),
    ('00000000-0000-0000-0000-00000000000b', 'beth@test', '15550000002'),
    ('00000000-0000-0000-0000-00000000000c', 'cara@test', '15550000003'),
    ('00000000-0000-0000-0000-00000000000d', 'dana@test', '15550000004'),
    ('00000000-0000-0000-0000-00000000000e', 'erin@test', '15550000005'),
    ('00000000-0000-0000-0000-00000000000f', 'fay@test',  '15550000006'),
    ('00000000-0000-0000-0000-000000000010', 'gus@test',  '15550000007'),
    ('00000000-0000-0000-0000-000000000011', 'kid@test',  '15550000008'),
    ('00000000-0000-0000-0000-000000000012', 'hana@test', null),
    ('00000000-0000-0000-0000-000000000013', 'ivy@test',  '15550000009')
) as m (id, email, phone);

insert into profiles (id, name, birthday, gender, location, is_active, seeking_min_age, seeking_max_age, seeking_max_distance_km) values
    ('00000000-0000-0000-0000-00000000000a', 'Adam', current_date - interval '30 years', 'male',   'SRID=4326;POINT(-97.7431 30.2672)', true,  25, 35, 50),
    ('00000000-0000-0000-0000-00000000000b', 'Beth', current_date - interval '28 years', 'female', 'SRID=4326;POINT(-97.7000 30.3000)', true,  25, 35, 50), -- ~5km
    ('00000000-0000-0000-0000-00000000000c', 'Cara', current_date - interval '40 years', 'female', 'SRID=4326;POINT(-97.7431 30.2672)', true,  25, 45, 50), -- too old for Adam
    ('00000000-0000-0000-0000-00000000000d', 'Dana', current_date - interval '29 years', 'female', 'SRID=4326;POINT(-96.7970 32.7767)', true,  25, 35, 50), -- Dallas, too far
    ('00000000-0000-0000-0000-00000000000e', 'Erin', current_date - interval '27 years', 'female', 'SRID=4326;POINT(-97.7431 30.2672)', false, 25, 35, 50), -- inactive
    ('00000000-0000-0000-0000-00000000000f', 'Fay',  current_date - interval '31 years', 'female', 'SRID=4326;POINT(-97.6500 30.3500)', true,  40, 50, 50), -- ~13km, wants 40–50
    ('00000000-0000-0000-0000-000000000010', 'Gus',  current_date - interval '30 years', 'male',   'SRID=4326;POINT(-97.7431 30.2672)', true,  25, 35, 50), -- same gender
    ('00000000-0000-0000-0000-000000000012', 'Hana', current_date - interval '29 years', 'female', 'SRID=4326;POINT(-97.7431 30.2672)', true,  25, 35, 50), -- phone unconfirmed
    ('00000000-0000-0000-0000-000000000013', 'Ivy',  current_date - interval '29 years', 'female', 'SRID=4326;POINT(-97.7431 30.2672)', true,  25, 35, 50); -- no profile photo

update profiles set profile_photo_path = id::text || '/profile.jpg' where name <> 'Ivy';
-- Stored files for Adam, Beth and Fay (Adam's matches) and Cara (not Adam's match).
insert into storage.objects (bucket_id, name, owner_id) values
    ('profile-photos', '00000000-0000-0000-0000-00000000000a/profile.jpg', '00000000-0000-0000-0000-00000000000a'),
    ('profile-photos', '00000000-0000-0000-0000-00000000000b/profile.jpg', '00000000-0000-0000-0000-00000000000b'),
    ('profile-photos', '00000000-0000-0000-0000-00000000000c/profile.jpg', '00000000-0000-0000-0000-00000000000c'),
    ('profile-photos', '00000000-0000-0000-0000-00000000000f/profile.jpg', '00000000-0000-0000-0000-00000000000f');

insert into push_tokens (token, member_id, platform) values
    ('ExponentPushToken[adam]', '00000000-0000-0000-0000-00000000000a', 'ios'),
    ('ExponentPushToken[beth]', '00000000-0000-0000-0000-00000000000b', 'android');

insert into questions (id, prompt, category) values
    ('00000000-0000-0000-0000-0000000000a1', 'What role does faith play in your daily life?', 'faith');
insert into profile_answers (profile_id, question_id, answer) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000a1', 'Prayer every morning.');

-- Joining
select throws_ok(
    $$ insert into profiles (id, name, birthday, gender, location, seeking_min_age, seeking_max_age)
       values ('00000000-0000-0000-0000-000000000011', 'Kid', current_date - interval '17 years', 'male', 'SRID=4326;POINT(0 0)', 18, 25) $$,
    '23514', null, 'members must be at least 18');
select throws_ok(
    $$ update profiles set seeking_min_age = 17 where id = '00000000-0000-0000-0000-00000000000a' $$,
    '23514', null, 'an age window cannot start below 18');
select throws_ok(
    $$ update profiles set profile_photo_path = '00000000-0000-0000-0000-00000000000b/profile.jpg'
       where id = '00000000-0000-0000-0000-00000000000a' $$,
    '23514', null, 'photos must come from the member''s own folder');
select throws_ok(
    $$ update profiles set photo_paths = array[
           '00000000-0000-0000-0000-00000000000a/1.jpg', '00000000-0000-0000-0000-00000000000a/2.jpg',
           '00000000-0000-0000-0000-00000000000a/3.jpg', '00000000-0000-0000-0000-00000000000a/4.jpg']
       where id = '00000000-0000-0000-0000-00000000000a' $$,
    '23514', null, 'at most three photos besides the profile photo');

-- Matching
select pg_temp.login('00000000-0000-0000-0000-00000000000a');

select results_eq(
    $$ select id from get_matches() $$,
    $$ values ('00000000-0000-0000-0000-00000000000b'::uuid), ('00000000-0000-0000-0000-00000000000f'::uuid) $$,
    'matches have a profile photo, are confirmed, active, the other gender, within the age window and distance, nearest first');
select is((select count(*)::int from profiles), 1, 'members read only their own profile row');
select is((select age from get_profile('00000000-0000-0000-0000-00000000000b')), 28, 'a card shows age');
select is((select distance_km from get_profile('00000000-0000-0000-0000-00000000000b')), 6, 'a card shows rounded distance');
select is(
    (select answers->0->>'answer' from get_profile('00000000-0000-0000-0000-00000000000b')),
    'Prayer every morning.', 'a card shows answers');
select is(
    (select profile_photo from get_profile('00000000-0000-0000-0000-00000000000b')),
    '00000000-0000-0000-0000-00000000000b/profile.jpg', 'a card shows the profile photo');
select ok(get_profile('00000000-0000-0000-0000-00000000000c') is null, 'a non-match''s card is hidden');
select results_eq(
    $$ select name from storage.objects where bucket_id = 'profile-photos' order by name $$,
    $$ values ('00000000-0000-0000-0000-00000000000a/profile.jpg'), ('00000000-0000-0000-0000-00000000000b/profile.jpg'),
              ('00000000-0000-0000-0000-00000000000f/profile.jpg') $$,
    'members see their own photos and their matches'' photos, no one else''s');
select throws_ok(
    $$ insert into storage.objects (bucket_id, name, owner_id)
       values ('profile-photos', '00000000-0000-0000-0000-00000000000b/fake.jpg', '00000000-0000-0000-0000-00000000000a') $$,
    '42501', null, 'members cannot upload into another member''s folder');

select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select is_empty($$ select * from get_matches() $$, 'only the viewer''s own preferences filter matches');

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
update profiles set seeking_max_distance_km = null where id = '00000000-0000-0000-0000-00000000000a';
select results_eq(
    $$ select id from get_matches() $$,
    $$ values ('00000000-0000-0000-0000-00000000000b'::uuid), ('00000000-0000-0000-0000-00000000000f'::uuid),
              ('00000000-0000-0000-0000-00000000000d'::uuid) $$,
    'with no distance limit, matches come from anywhere, still nearest first');
update profiles set seeking_max_distance_km = 50 where id = '00000000-0000-0000-0000-00000000000a';

-- Connecting
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select request_connection('00000000-0000-0000-0000-00000000000c') $$,
    'P0001', null, 'cannot request a non-match');
select lives_ok(
    $$ select request_connection('00000000-0000-0000-0000-00000000000b') $$,
    'can request a match');
reset role;
select is(
    pg_temp.last_push('ExponentPushToken[beth]') - 'data' - 'sound' - 'channelId',
    '{"to": "ExponentPushToken[beth]", "title": "New connection request", "body": "Adam would like to connect with you."}'::jsonb,
    'a request notifies the recipient');
select is(pg_temp.last_push('ExponentPushToken[beth]')->'data'->>'type', 'connection_pending', 'the notification says what happened');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select ok(
    not exists (select 1 from get_matches() where id = '00000000-0000-0000-0000-00000000000b'),
    'a requested member leaves the matches list');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body)
       select id, '00000000-0000-0000-0000-00000000000a', 'hi' from connections $$,
    '42501', null, 'cannot message before the request is accepted');
select throws_ok(
    $$ select respond_to_connection((select id from connections), true) $$,
    'P0001', null, 'cannot accept your own request');

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select respond_to_connection((select id from connections), true) $$, 'recipient can accept');
select lives_ok(
    $$ insert into messages (connection_id, sender_id, body)
       select id, '00000000-0000-0000-0000-00000000000b', 'Hello Adam' from connections $$,
    'can message once accepted');
reset role;
select results_eq(
    $$ select p->>'title' from pg_temp.pushes('ExponentPushToken[adam]') p $$,
    $$ values ('Request accepted'), ('Beth') $$,
    'an acceptance notifies the requester');
select is(
    pg_temp.last_push('ExponentPushToken[adam]') - 'data' - 'sound' - 'channelId' - 'to',
    '{"title": "Beth", "body": "Hello Adam", "badge": 1}'::jsonb,
    'a message notifies the other member with a preview and their unread count');
select is(
    (select count(*)::int from pg_temp.pushes('ExponentPushToken[beth]')), 1,
    'senders are not notified of their own messages');

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from messages), 1, 'both members read the conversation');

-- Inbox
select results_eq(
    $$ select member_name, status::text, is_incoming, last_message, last_message_mine, unread from get_connections() $$,
    $$ values ('Beth', 'accepted', false, 'Hello Adam', false, 1) $$,
    'the inbox shows the other member, the latest message and the unread count');
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select is((select is_incoming from get_connections()), true, 'the recipient sees the request as incoming');
select pg_temp.login('00000000-0000-0000-0000-000000000010');
select is_empty($$ select * from get_connections() $$, 'outsiders see none of it');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');

-- Read state
select results_eq(
    $$ select unread from get_unread_counts() $$, $$ values (1) $$,
    'a message from the other member is unread');
select lives_ok($$ select mark_read((select id from connections)) $$, 'members mark a conversation read');
select is_empty($$ select * from get_unread_counts() $$, 'nothing is unread after reading');
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select is_empty($$ select * from get_unread_counts() $$, 'a member''s own messages are never unread');
select is((select count(*)::int from connection_reads), 0, 'members cannot see when the other member read');
select pg_temp.login('00000000-0000-0000-0000-000000000010');
select throws_ok(
    $$ select mark_read((select id from connections where requester_id = '00000000-0000-0000-0000-00000000000a' limit 1)) $$,
    'P0001', null, 'outsiders cannot mark a conversation read');

select pg_temp.login('00000000-0000-0000-0000-000000000010');
select is((select count(*)::int from messages), 0, 'outsiders cannot read messages');
select is((select count(*)::int from connections), 0, 'outsiders cannot read connections');

-- Voice messages: Adam records one for Beth.
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok(
    $$ insert into storage.objects (bucket_id, name, owner_id)
       select 'voice-messages', id::text || '/00000000-0000-0000-0000-00000000000a/hello.m4a', '00000000-0000-0000-0000-00000000000a' from connections $$,
    'members upload a recording to a conversation they can message in');
select throws_ok(
    $$ insert into storage.objects (bucket_id, name, owner_id)
       select 'voice-messages', id::text || '/00000000-0000-0000-0000-00000000000b/hello.m4a', '00000000-0000-0000-0000-00000000000a' from connections $$,
    '42501', null, 'members cannot upload into the other member''s folder');
select lives_ok(
    $$ insert into messages (connection_id, sender_id, audio_path, audio_duration_ms, audio_levels)
       select id, '00000000-0000-0000-0000-00000000000a', id::text || '/00000000-0000-0000-0000-00000000000a/hello.m4a', 4200, '{0,40,100,20}' from connections $$,
    'members send a voice message, with its waveform');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body, audio_levels)
       select id, '00000000-0000-0000-0000-00000000000a', 'hi', '{10,20}' from connections $$,
    '23514', null, 'only voice messages have a waveform');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, audio_path, audio_duration_ms, audio_levels)
       select id, '00000000-0000-0000-0000-00000000000a', id::text || '/00000000-0000-0000-0000-00000000000a/hello.m4a', 4200, '{0,101}' from connections $$,
    '23514', null, 'waveform levels run from 0 to 100');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body, audio_path, audio_duration_ms)
       select id, '00000000-0000-0000-0000-00000000000a', 'hi', id::text || '/00000000-0000-0000-0000-00000000000a/hello.m4a', 4200 from connections $$,
    '23514', null, 'a message is text or voice, not both');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, audio_path, audio_duration_ms)
       select id, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b/hello.m4a', 4200 from connections $$,
    '23514', null, 'a voice message points into the sender''s own folder of that conversation');
reset role;
select is(
    pg_temp.last_push('ExponentPushToken[beth]')->>'body', 'Sent a voice message',
    'a voice message notifies the other member without a preview');
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select results_eq(
    $$ select last_message, last_message_mine from get_connections() $$,
    $$ values ('Voice message', false) $$,
    'the inbox shows a voice message as such');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'voice-messages'), 1,
    'the other member can play the recording');
select pg_temp.login('00000000-0000-0000-0000-000000000010');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'voice-messages'), 0,
    'outsiders cannot play recordings');
reset role;
delete from messages where audio_path is not null;

-- Parting ways
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select part_ways((select id from connections), '   ') $$,
    'P0001', null, 'parting ways needs a note');
select lives_ok(
    $$ select part_ways((select id from connections), 'Thank you for the conversations, Beth.') $$,
    'can part ways with a note');
reset role;
select is(
    pg_temp.last_push('ExponentPushToken[beth]')->>'title', 'Adam has parted ways',
    'parting ways notifies the other member');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body)
       select id, '00000000-0000-0000-0000-00000000000a', 'one more thing' from connections $$,
    '42501', null, 'cannot message after parting ways');

-- Blocking: Adam connects with Fay, then Fay blocks him.
select request_connection('00000000-0000-0000-0000-00000000000f');
select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select respond_to_connection((select id from connections), true);
insert into blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-00000000000a');

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body)
       select id, '00000000-0000-0000-0000-00000000000a', 'hello?' from connections
       where recipient_id = '00000000-0000-0000-0000-00000000000f' $$,
    '42501', null, 'a block stops messages, even from the blocked side');
select ok(get_profile('00000000-0000-0000-0000-00000000000f') is null, 'a block hides the blocker''s card');
select ok(
    not exists (select 1 from get_connections() where member_id = '00000000-0000-0000-0000-00000000000f'),
    'a block hides the conversation from the inbox');
select is_empty($$ select * from get_blocked_members() $$, 'the blocked side doesn''t see the block');
select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select results_eq(
    $$ select member_name, blocked_by_me from get_connections() where member_id = '00000000-0000-0000-0000-00000000000a' $$,
    $$ values ('Adam', true) $$,
    'the blocker keeps the conversation, marked as blocked by them');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select results_eq(
    $$ select name, age, profile_photo from get_blocked_members() $$,
    $$ values ('Adam', 30, '00000000-0000-0000-0000-00000000000a/profile.jpg') $$,
    'the blocker sees who they blocked: name, age and photo');
select ok(
    exists (select 1 from storage.objects where name = '00000000-0000-0000-0000-00000000000a/profile.jpg'),
    'the blocker can load the blocked member''s photo');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select ok(
    not exists (select 1 from storage.objects where owner_id = '00000000-0000-0000-0000-00000000000f'),
    'the blocked member still can''t see the blocker''s photos');
select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select lives_ok(
    $$ delete from blocks where blocked_id = '00000000-0000-0000-0000-00000000000a' $$,
    'members can unblock');
select ok(get_profile('00000000-0000-0000-0000-00000000000a') is not null, 'unblocking shows the profile again');
insert into blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-00000000000a');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
-- Checked as a privilege rather than by calling it: on the local image
-- (supabase/postgres 17.6.1.106) a denied function call segfaults the server.
select ok(
    not has_function_privilege('authenticated', 'is_blocked(uuid, uuid)', 'execute'),
    'members cannot probe who blocked whom');

-- Reporting: Fay (who blocked Adam) reports him; Adam reports Beth over her message.
select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select lives_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000a', 'harassment') $$,
    'members can report someone they have already blocked');
select ok(
    not exists (select 1 from get_connections() where member_id = '00000000-0000-0000-0000-00000000000a'),
    'reporting someone takes the conversation out of the reporter''s inbox too');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000c', 'scam') $$,
    'P0001', null, 'members cannot report someone they have never seen');
select throws_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000a', 'scam') $$,
    'P0001', null, 'members cannot report themselves');
select throws_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000b', 'other') $$,
    '23514', null, 'an "other" report needs details');
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select throws_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000a', 'inappropriate', null, (select id from messages)) $$,
    'P0001', null, 'a reported message must be from the reported member');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok(
    $$ select report_member('00000000-0000-0000-0000-00000000000b', 'inappropriate', 'Not appropriate.', (select id from messages)) $$,
    'members can report a member over one of their messages');
select ok(get_profile('00000000-0000-0000-0000-00000000000b') is null, 'reporting someone also blocks them');
select is((select count(*)::int from reports), 0, 'members cannot read reports');

-- Devices
select pg_temp.login('00000000-0000-0000-0000-000000000010');
select throws_ok(
    $$ select register_push_token('not-a-token', 'ios') $$,
    '23514', null, 'only Expo push tokens are accepted');
select lives_ok(
    $$ select register_push_token('ExponentPushToken[adam]', 'ios') $$,
    'a device moves to whoever signs in on it');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from push_tokens), 0, 'the previous member stops getting that device''s notifications');
select ok(
    not has_function_privilege('authenticated', 'notify_member(uuid, text, text, jsonb, int)', 'execute'),
    'members cannot send notifications themselves');

-- Feedback
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select lives_ok(
    $$ insert into feedback (kind, body, platform, app_version) values ('idea', 'Love the parting notes.', 'web', '0.1.0') $$,
    'members can send feedback');
select throws_ok(
    $$ insert into feedback (member_id, kind, body) values ('00000000-0000-0000-0000-00000000000a', 'bug', 'not me') $$,
    '42501', null, 'members cannot send feedback as someone else');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from feedback), 0, 'members cannot read others'' feedback');

-- Deleting an account (done by the delete-account Edge Function): Beth's auth
-- user goes, taking her profile and connections with it.
reset role;
select lives_ok(
    $$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000b' $$,
    'deleting an auth user succeeds');
select ok(
    not exists (select 1 from profiles where id = '00000000-0000-0000-0000-00000000000b'),
    'the profile is deleted with the account');
select ok(
    not exists (select 1 from connections where '00000000-0000-0000-0000-00000000000b' in (requester_id, recipient_id)),
    'connections and their messages are deleted with the account');
select is(
    (select member_id from feedback where body = 'Love the parting notes.'), null,
    'feedback is kept, anonymised, when its sender deletes their account');

select is(
    (select row(reporter_id, reported_id, message_body)::text from reports where reason = 'inappropriate'),
    row('00000000-0000-0000-0000-00000000000a'::uuid, null::uuid, 'Hello Adam')::text,
    'reports and the reported message are kept when the reported member deletes their account');

select * from finish();
rollback;
