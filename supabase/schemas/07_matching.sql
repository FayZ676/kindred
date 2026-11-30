-- What one member sees of another: age rather than birthday, rounded distance
-- rather than location, and their answers to active questions.
create type "profile_card" as (
    "id" uuid,
    "name" text,
    "age" int,
    "about" text,
    "profile_photo" text, -- storage path; the app turns paths into signed URLs
    "photos" text[],
    "distance_km" int,
    "answers" jsonb -- [{question_id, category, prompt, answer}] in question order
);

-- The members `viewer` can be matched with, nearest first: active, of the
-- other gender, within the viewer's age window and distance (if any), not
-- blocked either way, and with no connection between them yet.
-- Both must have a profile photo, have confirmed their email and phone, and
-- be members (03a_membership.sql), so lapsed members drop out of everyone's
-- matches and requests only go to people who can answer. Every connection starts
-- here, and confirmations are never revoked, so this one check covers
-- requests, responses and messages too.
create function "matches_for"("viewer" uuid)
returns table ("profile_id" uuid, "distance_m" float8)
language sql
stable
security definer
set search_path = ''
as $$
    select t.id, extensions.st_distance(v.location, t.location)
    from public.profiles v
    join public.profiles t
      on t.id <> v.id
     and t.is_active
     and t.gender <> v.gender
     and extract(year from age(t.birthday)) between v.seeking_min_age and v.seeking_max_age
     and (
         v.seeking_max_distance_km is null
         or extensions.st_dwithin(v.location, t.location, v.seeking_max_distance_km * 1000)
     )
    join auth.users vu on vu.id = v.id
    join auth.users tu on tu.id = t.id
    where v.id = viewer
      and v.is_active
      and v.profile_photo_path is not null and t.profile_photo_path is not null
      and vu.email_confirmed_at is not null and vu.phone_confirmed_at is not null
      and tu.email_confirmed_at is not null and tu.phone_confirmed_at is not null
      and public.is_member(v.id) and public.is_member(t.id)
      and not public.is_blocked(v.id, t.id)
      and not exists (
          select 1 from public.connections c
          where least(c.requester_id, c.recipient_id) = least(v.id, t.id)
            and greatest(c.requester_id, c.recipient_id) = greatest(v.id, t.id)
      )
    order by 2;
$$;

create function "profile_card_for"("viewer" uuid, "target" uuid)
returns "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select row(
        t.id,
        t.name,
        extract(year from age(t.birthday))::int,
        t.about,
        t.profile_photo_path,
        t.photo_paths,
        round(extensions.st_distance(v.location, t.location) / 1000)::int,
        coalesce((
            select jsonb_agg(jsonb_build_object(
                'question_id', q.id,
                'category', q.category,
                'prompt', q.prompt,
                'answer', a.answer
            ) order by q.sort_order)
            from public.profile_answers a
            join public.questions q on q.id = a.question_id
            where a.profile_id = t.id and q.is_active
        ), '[]'::jsonb)
    )::public.profile_card
    from public.profiles v, public.profiles t
    where v.id = viewer and t.id = target;
$$;

-- Internal building blocks; members reach them only through the functions below.
revoke execute on function "matches_for"(uuid) from public, anon, authenticated;
revoke execute on function "profile_card_for"(uuid, uuid) from public, anon, authenticated;

-- Everyone the signed-in member can be matched with, nearest first.
-- Paginate with .range() from the client.
create function "get_matches"()
returns setof "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select (public.profile_card_for(auth.uid(), m.profile_id)).*
    from public.matches_for(auth.uid()) m
    order by m.distance_m;
$$;

-- Whether the signed-in member may see this member's profile and photos:
-- themselves, a current match, or anyone they share a connection with (so
-- history survives parting ways). Never when either has blocked the other.
create function "can_view_profile"("profile_id" uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select can_view_profile.profile_id = auth.uid()
        or (
            not public.is_blocked(auth.uid(), can_view_profile.profile_id)
            and (
                exists (select 1 from public.matches_for(auth.uid()) m where m.profile_id = can_view_profile.profile_id)
                or exists (
                    select 1 from public.connections c
                    where (c.requester_id = auth.uid() and c.recipient_id = can_view_profile.profile_id)
                       or (c.recipient_id = auth.uid() and c.requester_id = can_view_profile.profile_id)
                )
            )
        );
$$;

-- One member's card, if the signed-in member may see it; null otherwise.
create function "get_profile"("profile_id" uuid)
returns "profile_card"
language sql
stable
security definer
set search_path = ''
as $$
    select public.profile_card_for(auth.uid(), get_profile.profile_id)
    where public.can_view_profile(get_profile.profile_id);
$$;

revoke execute on function "get_matches"() from public, anon;
revoke execute on function "can_view_profile"(uuid) from public, anon;
revoke execute on function "get_profile"(uuid) from public, anon;
