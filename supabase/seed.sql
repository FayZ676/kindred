-- DRAFT content for testing. Loaded into the local database on `supabase db reset`.
-- Everything here is a placeholder for the team to rewrite. Quotations in
-- particular must be checked word for word against the Bahá'í Reference
-- Library (bahai.org/library) before anyone outside the team sees them.

insert into questions (prompt, category, sort_order) values
    ('What role does faith play in your daily life?', 'faith', 10),
    ('Which of the Writings or prayers do you return to most, and why?', 'faith', 20),
    ('How do you serve your community, or how would you like to?', 'faith', 30),
    ('What did your family teach you about love, by example?', 'family', 40),
    ('How do you picture parental consent fitting into your path to marriage?', 'family', 50),
    ('Do you hope to raise children? What would you want them to learn from you?', 'family', 60),
    ('What are you working towards over the next five years?', 'life_goals', 70),
    ('Where in the world could you see yourself living, and why?', 'life_goals', 80),
    ('What does a well-lived life look like to you?', 'life_goals', 90),
    ('What does a spiritual partnership mean to you in practice?', 'partnership', 100),
    ('How do you handle disagreements with someone you love?', 'partnership', 110),
    ('What do you need from a partner to feel supported?', 'partnership', 120);

insert into conversation_starters (prompt) values
    ('What is something you have changed your mind about in the last few years?'),
    ('When do you feel most like yourself?'),
    ('What is a small act of kindness someone showed you that you still remember?'),
    ('Which virtue are you working on right now?'),
    ('What does a good day look like for you, from morning to night?'),
    ('Who has shaped who you are the most, and how?'),
    ('What is a question you wish people asked you more often?'),
    ('What have you learned from a hard season in your life?'),
    ('How do you like to spend a Holy Day?'),
    ('What would you want to be remembered for?');

-- The opening quotes: passages on love, approved 29 November 2026 from
-- supabase/quotes/courtship-candidates.md (P7–P15). Same as the hosted project.
insert into quotes (body, source) values
  ('…for this real oneness is a gleaming out of the love of God.', '''Abdu''l-Bahá, Selections from the Writings of ''Abdu''l-Bahá, 84'),
  ('Thus is the primal oneness made to appear; thus is laid the foundation of love in the spirit.', '''Abdu''l-Bahá, Selections from the Writings of ''Abdu''l-Bahá, 87'),
  ('…both are enamored of the same matchless Face, both live and move through the same spirit…', '''Abdu''l-Bahá, Selections from the Writings of ''Abdu''l-Bahá, 84'),
  ('I loved thy creation, hence I created thee.', 'Bahá''u''lláh, The Hidden Words, Arabic 4'),
  ('Out of the clay of love I molded thee, how dost thou busy thyself with another?', 'Bahá''u''lláh, The Hidden Words, Arabic 13'),
  ('I have breathed within thee a breath of My own Spirit, that thou mayest be My lover.', 'Bahá''u''lláh, The Hidden Words, Arabic 19'),
  ('Thy heart is My home; sanctify it for My descent.', 'Bahá''u''lláh, The Hidden Words, Arabic 59'),
  ('Thy Paradise is My love; thy heavenly home, reunion with Me.', 'Bahá''u''lláh, The Hidden Words, Arabic 6'),
  ('My love is in thee, know it, that thou mayest find Me near unto thee.', 'Bahá''u''lláh, The Hidden Words, Arabic 10');

-- Demo members, so the matches list has someone in it locally. Local only:
-- seed.sql never runs against the hosted project. Their photo paths point at
-- files that don't exist, so they show as blank circles.
-- Supabase Auth reads these rows when a demo member signs in (Sophie and
-- Stefano have test codes in config.toml), and it fails on nulls in the
-- token and timestamp columns, so those are filled in.
insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at, phone, phone_confirmed_at, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
    phone_change, phone_change_token, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email, now(), phone, now(), now(), now(),
       '', '', '', '', '', '', '', ''
from (values
    ('d0000000-0000-0000-0000-000000000001', 'sophie@demo.test',  '15550001001'),
    ('d0000000-0000-0000-0000-000000000002', 'aliyeh@demo.test',  '15550001002'),
    ('d0000000-0000-0000-0000-000000000003', 'valeria@demo.test', '15550001003'),
    ('d0000000-0000-0000-0000-000000000004', 'stefano@demo.test', '15550001004'),
    ('d0000000-0000-0000-0000-000000000005', 'daniel@demo.test',  '15550001005'),
    ('d0000000-0000-0000-0000-000000000006', 'kian@demo.test',    '15550001006')
) as m (id, email, phone);

insert into profiles (id, name, birthday, gender, location, about, profile_photo_path, seeking_min_age, seeking_max_age, seeking_max_distance_km) values
    ('d0000000-0000-0000-0000-000000000001', 'Sophie',  current_date - interval '27 years', 'female', 'SRID=4326;POINT(-97.74 30.27)',
     'I''m social and warm, but can disappear when I''m overwhelmed. I''m looking for someone kind and emotionally steady who wants to grow together.',
     'd0000000-0000-0000-0000-000000000001/profile.jpg', 25, 38, null),
    ('d0000000-0000-0000-0000-000000000002', 'Aliyeh',  current_date - interval '29 years', 'female', 'SRID=4326;POINT(-122.03 37.33)',
     'I''m independent and a little reserved, but playful once I''m comfortable. Looking for someone patient and grounded who values honesty.',
     'd0000000-0000-0000-0000-000000000002/profile.jpg', 25, 38, null),
    ('d0000000-0000-0000-0000-000000000003', 'Valeria', current_date - interval '31 years', 'female', 'SRID=4326;POINT(-87.68 42.05)',
     'Teacher, gardener, and a terrible but enthusiastic singer.',
     'd0000000-0000-0000-0000-000000000003/profile.jpg', 25, 40, null),
    ('d0000000-0000-0000-0000-000000000004', 'Stefano', current_date - interval '34 years', 'male',   'SRID=4326;POINT(-87.68 42.05)',
     'I like to think that I live with intention and stay curious about the world around me.',
     'd0000000-0000-0000-0000-000000000004/profile.jpg', 25, 38, null),
    ('d0000000-0000-0000-0000-000000000005', 'Daniel',  current_date - interval '30 years', 'male',   'SRID=4326;POINT(-122.03 37.33)',
     'Engineer by day, amateur cook by night. Service and family mean a lot to me.',
     'd0000000-0000-0000-0000-000000000005/profile.jpg', 24, 36, null),
    ('d0000000-0000-0000-0000-000000000006', 'Kian',    current_date - interval '28 years', 'male',   'SRID=4326;POINT(-97.74 30.27)',
     'Musician and youth group animator. I''m happiest outdoors with good friends.',
     'd0000000-0000-0000-0000-000000000006/profile.jpg', 23, 35, null);

-- Every demo member answers the first three questions.
insert into profile_answers (profile_id, question_id, answer)
select p.id, q.id, 'A demo answer from ' || p.name || '. Real members write their own.'
from profiles p
cross join (select id from questions order by sort_order limit 3) q
where p.id::text like 'd0000000-%';

-- Demo members are members for good, so they appear in matches and can
-- message without a store purchase. To make your own local account a member:
--   insert into memberships (member_id) select id from auth.users where phone = '1555…';
insert into memberships (member_id)
select id from profiles where id::text like 'd0000000-%';
