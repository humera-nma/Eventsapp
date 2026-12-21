-- Seed data for local development: starting question sets and sample events.
-- Runs automatically on `supabase db reset`.

insert into public.questions (key, question_set, label, help_text, type, options, validation, required, sensitive, ai_usable, locked, sort_order) values
  -- Matchmaking set
  ('meet_gender', 'matchmaking', 'I''d like to meet', null, 'single_choice',
    '["Men", "Women", "Anyone"]', '{}', true, true, false, true, 10),
  ('meet_age_range', 'matchmaking', 'Age range', 'The youngest and oldest you''d like to meet', 'number_range',
    '[]', '{"min": 18, "max": 99}', true, false, false, true, 20),
  ('looking_for', 'matchmaking', 'What are you looking for?', null, 'single_choice',
    '["A long-term relationship", "Open to see where it goes", "Something more casual"]', '{}', true, false, true, false, 30),
  ('children', 'matchmaking', 'Children', null, 'single_choice',
    '["Have children", "Want children", "Don''t want children", "Not sure yet"]', '{}', false, false, true, false, 40),
  ('values', 'matchmaking', 'Three things you value in a partner', null, 'long_text',
    '[]', '{"max_length": 300}', true, false, true, false, 50),
  ('weekend', 'matchmaking', 'A typical weekend for you', null, 'long_text',
    '[]', '{"max_length": 300}', false, false, true, false, 60),
  ('dealbreakers', 'matchmaking', 'Any dealbreakers?', 'Only admins see this', 'long_text',
    '[]', '{"max_length": 300}', false, false, true, false, 70),
  -- General set
  ('interests', 'general', 'Interests and hobbies', null, 'multi_choice',
    '["Board games", "Quizzes", "Food and drink", "Music", "Sport", "Outdoors", "Arts"]', '{}', false, false, false, false, 10),
  ('favourite_games', 'general', 'Favourite games', null, 'short_text',
    '[]', '{"max_length": 120}', false, false, false, false, 20),
  ('heard_about', 'general', 'How did you hear about us?', null, 'single_choice',
    '["Instagram", "TikTok", "A friend", "Google", "Other"]', '{}', false, false, false, false, 30),
  ('dietary', 'general', 'Dietary needs', null, 'short_text',
    '[]', '{"max_length": 120}', false, false, false, false, 40),
  ('accessibility', 'general', 'Accessibility needs', 'Anything we should know to make the night work for you', 'short_text',
    '[]', '{"max_length": 200}', false, true, false, false, 50);

with e as (
  insert into public.events (title, type, description, starts_at, ends_at, venue_area, capacity, price_pence,
                             age_min, age_max, admission, apply_by, status, match_picks_enabled)
  values
    ('Matchmaking Supper Club', 'matchmaking',
      'A three-course supper with rotating seats, so you meet everyone at the table.',
      date_trunc('day', now()) + interval '40 days 19 hours', date_trunc('day', now()) + interval '40 days 22 hours',
      'Jewellery Quarter', 24, 3500, 28, 38, 'approval', now() + interval '30 days', 'published', true),
    ('Board Games & Bao', 'games',
      'Bao buns and a shelf of board games. Come alone or with friends.',
      date_trunc('day', now()) + interval '46 days 19 hours', date_trunc('day', now()) + interval '46 days 22 hours',
      'Digbeth', 30, 1500, null, null, 'first_come', null, 'published', false),
    ('Singles Quiz Night', 'singles',
      'Teams are mixed up each round, so you chat to everyone.',
      date_trunc('day', now()) + interval '53 days 19 hours', date_trunc('day', now()) + interval '53 days 22 hours',
      'Moseley', 40, 2000, 25, 40, 'approval', now() + interval '45 days', 'published', false)
  returning id, type
)
insert into public.event_question_sets (event_id, question_set)
select id, 'matchmaking'::public.question_set from e where type = 'matchmaking'
union all
select id, 'general'::public.question_set from e where type in ('games', 'singles');
