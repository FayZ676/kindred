begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

-- Sign in as a member for the statements that follow (transaction-local).
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
end $$;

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
-- Stored files for Adam, Beth (Adam's match) and Cara (not Adam's match).
insert into storage.objects (bucket_id, name, owner_id) values
    ('profile-photos', '00000000-0000-0000-0000-00000000000a/profile.jpg', '00000000-0000-0000-0000-00000000000a'),
    ('profile-photos', '00000000-0000-0000-0000-00000000000b/profile.jpg', '00000000-0000-0000-0000-00000000000b'),
    ('profile-photos', '00000000-0000-0000-0000-00000000000c/profile.jpg', '00000000-0000-0000-0000-00000000000c');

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
    $$ values ('00000000-0000-0000-0000-00000000000a/profile.jpg'), ('00000000-0000-0000-0000-00000000000b/profile.jpg') $$,
    'members see their own photos and their matches'' photos, no one else''s');
select throws_ok(
    $$ insert into storage.objects (bucket_id, name, owner_id)
       values ('profile-photos', '00000000-0000-0000-0000-00000000000b/fake.jpg', '00000000-0000-0000-0000-00000000000a') $$,
    '42501', null, 'members cannot upload into another member''s folder');

select pg_temp.login('00000000-0000-0000-0000-00000000000f');
select is_empty($$ select * from get_matches() $$, 'only the viewer''s own preferences filter matches');

-- Connecting
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select request_connection('00000000-0000-0000-0000-00000000000c') $$,
    'P0001', null, 'cannot request a non-match');
select lives_ok(
    $$ select request_connection('00000000-0000-0000-0000-00000000000b') $$,
    'can request a match');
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

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from messages), 1, 'both members read the conversation');

select pg_temp.login('00000000-0000-0000-0000-000000000010');
select is((select count(*)::int from messages), 0, 'outsiders cannot read messages');
select is((select count(*)::int from connections), 0, 'outsiders cannot read connections');

-- Parting ways
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select part_ways((select id from connections), '   ') $$,
    'P0001', null, 'parting ways needs a note');
select lives_ok(
    $$ select part_ways((select id from connections), 'Thank you for the conversations, Beth.') $$,
    'can part ways with a note');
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
-- Checked as a privilege rather than by calling it: on the local image
-- (supabase/postgres 17.6.1.106) a denied function call segfaults the server.
select ok(
    not has_function_privilege('authenticated', 'is_blocked(uuid, uuid)', 'execute'),
    'members cannot probe who blocked whom');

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

select * from finish();
rollback;
