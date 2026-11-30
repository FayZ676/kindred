-- During the beta Kindred is only in the US and Canada.

-- Auth's Before User Created hook (config.toml [auth.hook.before_user_created]).
-- A phone sign-in creates the user before the code is texted, so refusing
-- here means no SMS goes out, even to someone calling the Auth API directly
-- and skipping the app's own check (mobile/src/lib/phone.ts, which keeps the
-- same list). Numbers must be +1 and not in an area code that belongs to
-- another country; US territories count as the US. Email-only sign-ups have no
-- phone and pass through.
create function "hook_before_user_created"("event" jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
    digits text := regexp_replace(coalesce("event"->'user'->>'phone', ''), '\D', '', 'g');
begin
    if digits = '' then
        return '{}'::jsonb;
    end if;
    if digits !~ '^1[2-9][0-9]{9}$' or substr(digits, 2, 3) = any (array[
        '242', '246', '264', '268', '284', '345', '441', '456', '473', '649', '658', '664', '721',
        '758', '767', '784', '809', '829', '849', '868', '869', '876', '900'
    ]) then
        return jsonb_build_object('error', jsonb_build_object(
            'http_code', 403,
            'message', 'During the beta, Kindred is only available in the US and Canada.'
        ));
    end if;
    return '{}'::jsonb;
end;
$$;

grant execute on function "hook_before_user_created"(jsonb) to supabase_auth_admin;
revoke execute on function "hook_before_user_created"(jsonb) from public, anon, authenticated;

-- A member whose location is outside the US and Canada joins the waitlist
-- from onboarding, with the email they verified there, so we know where demand
-- is. Joining twice keeps one row per email and country.
create function "join_waitlist"("country" text)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.waitlist_signups (email, country)
    select u.email, join_waitlist.country
    from auth.users u
    where u.id = auth.uid()
      and u.email is not null
      and not exists (
          select 1 from public.waitlist_signups w
          where w.email = u.email and w.country is not distinct from join_waitlist.country
      );
$$;

revoke execute on function "join_waitlist"(text) from public, anon;
