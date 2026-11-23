-- Permanently delete the signed-in member's account and everything tied to it:
-- profile, answers, blocks, connections, and the messages in those
-- connections (so the conversation disappears for the other member as well).
-- Store subscriptions are separate; the app must tell members to cancel there.
create function "delete_account"()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'Not signed in';
    end if;
    delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function "delete_account"() from public, anon;
