-- The only ways a connection changes. Each acts as the signed-in member and
-- raises an error, rather than returning nothing, when the action isn't allowed.

-- Ask a current match to connect.
create function "request_connection"("recipient_id" uuid)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if not exists (
        select 1 from public.matches_for(auth.uid()) m
        where m.profile_id = request_connection.recipient_id
    ) then
        raise exception 'That member is not one of your matches';
    end if;

    insert into public.connections (requester_id, recipient_id)
    values (auth.uid(), request_connection.recipient_id)
    returning * into result;
    return result;
end;
$$;

-- Accept or decline a pending request sent to the signed-in member.
create function "respond_to_connection"("connection_id" uuid, "accept" boolean)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if not public.is_member(auth.uid()) then
        raise exception 'Kindred membership has ended';
    end if;

    update public.connections
    set status = case when accept then 'accepted' else 'declined' end::public.connection_status,
        responded_at = now()
    where id = respond_to_connection.connection_id
      and recipient_id = auth.uid()
      and status = 'pending'
    returning * into result;

    if not found then
        raise exception 'No pending request to respond to';
    end if;
    return result;
end;
$$;

-- End an accepted connection, leaving a note for the other member.
-- The conversation stays readable but closes to new messages.
create function "part_ways"("connection_id" uuid, "note" text)
returns "connections"
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.connections;
begin
    if coalesce(trim(note), '') = '' then
        raise exception 'Parting ways needs a note';
    end if;

    update public.connections
    set status = 'parted',
        parted_by = auth.uid(),
        parted_at = now(),
        parting_note = trim(note)
    where id = part_ways.connection_id
      and auth.uid() in (requester_id, recipient_id)
      and status = 'accepted'
    returning * into result;

    if not found then
        raise exception 'No accepted connection to part ways with';
    end if;
    return result;
end;
$$;

revoke execute on function "request_connection"(uuid) from public, anon;
revoke execute on function "respond_to_connection"(uuid, boolean) from public, anon;
revoke execute on function "part_ways"(uuid, text) from public, anon;
