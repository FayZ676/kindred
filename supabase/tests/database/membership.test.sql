begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

delete from auth.users;

create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
end $$;

create function pg_temp.logout() returns void language plpgsql as $$
begin
    perform set_config('role', 'postgres', true);
end $$;

-- Two members who match each other in Austin: Adam and Beth.
insert into auth.users (id, email, email_confirmed_at, phone, phone_confirmed_at) values
    ('00000000-0000-0000-0000-00000000000a', 'adam@test', now(), '15550000001', now()),
    ('00000000-0000-0000-0000-00000000000b', 'beth@test', now(), '15550000002', now());

insert into profiles (id, name, birthday, gender, location, profile_photo_path, seeking_min_age, seeking_max_age) values
    ('00000000-0000-0000-0000-00000000000a', 'Adam', current_date - interval '30 years', 'male',   'SRID=4326;POINT(-97.7431 30.2672)', '00000000-0000-0000-0000-00000000000a/p.jpg', 25, 35),
    ('00000000-0000-0000-0000-00000000000b', 'Beth', current_date - interval '28 years', 'female', 'SRID=4326;POINT(-97.7000 30.3000)', '00000000-0000-0000-0000-00000000000b/p.jpg', 25, 35);

-- Without membership, nobody matches.
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is_empty($$ select * from get_matches() $$, 'non-members see no matches');
select pg_temp.logout();

-- Adam starts a trial; Beth is still not a member.
insert into memberships (member_id, expires_at, is_trial)
values ('00000000-0000-0000-0000-00000000000a', now() + interval '7 days', true);

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is_empty($$ select * from get_matches() $$, 'members don''t see non-members');
select pg_temp.logout();

insert into memberships (member_id, expires_at)
values ('00000000-0000-0000-0000-00000000000b', now() + interval '1 month');

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select results_eq(
    $$ select id from get_matches() $$,
    $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$,
    'members see each other, a trial counting as membership');

-- Members read their own membership, not anyone else's, and can't change it.
select results_eq(
    $$ select member_id from memberships $$,
    $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$,
    'members read only their own membership');
select throws_ok(
    $$ insert into memberships (member_id) values ('00000000-0000-0000-0000-00000000000a') $$,
    '42501', null, 'members cannot grant themselves membership');
update memberships set expires_at = null;
select pg_temp.logout();
select is(
    (select expires_at is not null from memberships where member_id = '00000000-0000-0000-0000-00000000000a'),
    true, 'members cannot extend their membership');
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ select is_member('00000000-0000-0000-0000-00000000000b') $$,
    '42501', null, 'members cannot check whether someone else is a member');

-- Adam asks Beth to connect, then Beth's membership lapses.
select lives_ok(
    $$ select request_connection('00000000-0000-0000-0000-00000000000b') $$,
    'members can ask each other to connect');
select pg_temp.logout();
update memberships set expires_at = now() - interval '1 minute'
where member_id = '00000000-0000-0000-0000-00000000000b';

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select throws_ok(
    $$ select respond_to_connection((select id from connections), true) $$,
    'Kindred membership has ended', 'lapsed members cannot accept requests');
select pg_temp.logout();

-- Beth renews and accepts; then Adam's membership lapses.
update memberships set expires_at = now() + interval '1 month'
where member_id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select lives_ok(
    $$ select respond_to_connection((select id from connections), true) $$,
    'members can accept requests');
select pg_temp.logout();

update memberships set expires_at = now() - interval '1 minute'
where member_id = '00000000-0000-0000-0000-00000000000a';

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select throws_ok(
    $$ insert into messages (connection_id, sender_id, body)
       values ((select id from connections), '00000000-0000-0000-0000-00000000000a', 'Hello') $$,
    '42501', null, 'lapsed members cannot send messages');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select lives_ok(
    $$ insert into messages (connection_id, sender_id, body)
       values ((select id from connections), '00000000-0000-0000-0000-00000000000b', 'Hello') $$,
    'members can still message a lapsed member');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select results_eq(
    $$ select body from messages $$,
    $$ values ('Hello') $$,
    'lapsed members still read their conversations');

-- A membership with no end date never lapses.
select pg_temp.logout();
update memberships set expires_at = null
where member_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok(
    $$ insert into messages (connection_id, sender_id, body)
       values ((select id from connections), '00000000-0000-0000-0000-00000000000a', 'Back again') $$,
    'a membership without an end date never lapses');

select * from finish();
rollback;
