-- Events app: initial schema
-- Roles: member, admin, owner. Owners alone confirm payments, mark refunds,
-- change settings, change roles and export the marketing list.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('member', 'admin', 'owner');
create type public.event_type as enum ('games', 'singles', 'matchmaking');
create type public.event_status as enum ('draft', 'published', 'closed', 'cancelled');
create type public.admission_mode as enum ('approval', 'first_come');
create type public.question_set as enum ('profile', 'matchmaking', 'general');
create type public.question_type as enum (
  'short_text', 'long_text', 'single_choice', 'multi_choice',
  'scale', 'number', 'number_range', 'date', 'yes_no'
);
create type public.application_status as enum (
  'applied', 'waitlisted', 'invited', 'confirmed', 'declined',
  'released', 'withdrawn', 'cancelled', 'attended', 'no_show'
);
create type public.refund_status as enum ('none', 'due', 'refunded', 'declined');

-- ---------------------------------------------------------------------------
-- Settings (single row, owner-editable)
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  payment_window_hours int not null default 48 check (payment_window_hours > 0),
  cancellation_cutoff_hours int not null default 72 check (cancellation_cutoff_hours >= 0),
  match_picks_window_hours int not null default 72 check (match_picks_window_hours > 0),
  matchmaking_retention_months int not null default 12 check (matchmaking_retention_months > 0),
  bank_account_name text,
  bank_sort_code text,
  bank_account_number text,
  updated_at timestamptz not null default now()
);
insert into public.settings default values;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  date_of_birth date,
  gender text,
  photos text[] not null default '{}',
  role public.user_role not null default 'member',
  marketing_opt_in boolean not null default false,
  marketing_opt_in_at timestamptz,
  marketing_opt_out_at timestamptz,
  marketing_opt_in_source text,
  special_category_consent_at timestamptz,
  blocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

-- Role helpers. SECURITY DEFINER so they can read profiles regardless of RLS.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'owner'));
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner');
$$;

-- Internal flag so trusted functions can update rows that members can't.
create or replace function public.is_bypass()
returns boolean language sql stable as $$
  select coalesce(current_setting('app.bypass', true), 'off') = 'on';
$$;

-- Create a profile for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Guard profile writes. Checks only apply to signed-in API users, so the SQL
-- editor (auth.uid() is null) can bootstrap the first owner.
create or replace function public.profiles_before_write()
returns trigger language plpgsql as $$
begin
  if new.date_of_birth is not null
     and new.date_of_birth > (current_date - interval '18 years')::date then
    raise exception 'Members must be 18 or over';
  end if;

  if tg_op = 'UPDATE' then
    if auth.uid() is not null then
      if new.role is distinct from old.role and not public.is_owner() then
        raise exception 'Only owners can change roles';
      end if;
      if new.blocked_at is distinct from old.blocked_at and not public.is_admin() then
        raise exception 'Not allowed';
      end if;
      if new.email is distinct from old.email and not public.is_admin() then
        new.email := old.email;
      end if;
    end if;
    if new.marketing_opt_in and not old.marketing_opt_in then
      new.marketing_opt_in_at := now();
    elsif not new.marketing_opt_in and old.marketing_opt_in then
      new.marketing_opt_out_at := now();
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- Private admin notes about a member (never visible to members).
create table public.member_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  note text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type public.event_type not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue_area text not null,
  capacity int not null check (capacity > 0),
  price_pence int not null default 0 check (price_pence >= 0),
  age_min int check (age_min is null or age_min >= 18),
  age_max int check (age_max is null or age_max >= 18),
  admission public.admission_mode not null default 'approval',
  apply_by timestamptz,
  status public.event_status not null default 'draft',
  match_picks_enabled boolean not null default false,
  match_picks_close_at timestamptz,
  cover_image_url text,
  cancelled_reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_starts_at_idx on public.events (starts_at);

-- Full address, readable only by admins and confirmed guests.
create table public.event_private (
  event_id uuid primary key references public.events (id) on delete cascade,
  venue_address text
);

-- Which question sets an event asks for (matchmaking, general or both).
create table public.event_question_sets (
  event_id uuid not null references public.events (id) on delete cascade,
  question_set public.question_set not null check (question_set <> 'profile'),
  primary key (event_id, question_set)
);

-- ---------------------------------------------------------------------------
-- Question builder
-- ---------------------------------------------------------------------------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  question_set public.question_set not null,
  label text not null,
  help_text text,
  type public.question_type not null,
  options jsonb not null default '[]'::jsonb,
  validation jsonb not null default '{}'::jsonb,
  required boolean not null default false,
  sensitive boolean not null default false,
  ai_usable boolean not null default false,
  locked boolean not null default false,
  sort_order int not null default 0,
  version int not null default 1,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Locked questions: wording can change, type/options/key cannot.
-- Changing options on any question bumps its version.
create or replace function public.questions_before_update()
returns trigger language plpgsql as $$
begin
  if old.locked and auth.uid() is not null and (
       new.type is distinct from old.type
    or new.options is distinct from old.options
    or new.key is distinct from old.key
    or new.locked is distinct from old.locked
  ) then
    raise exception 'This question is locked: only its wording can change';
  end if;
  if new.options is distinct from old.options or new.type is distinct from old.type then
    new.version := old.version + 1;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger questions_before_update
  before update on public.questions
  for each row execute function public.questions_before_update();

create table public.answers (
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  question_version int not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- ---------------------------------------------------------------------------
-- Applications (one per person per event)
-- ---------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.application_status not null default 'applied',
  payment_reference text not null unique,
  amount_due_pence int not null default 0,
  invited_at timestamptz,
  pay_by timestamptz,
  paid_confirmed_at timestamptz,
  paid_amount_pence int,
  paid_on date,
  paid_note text,
  paid_confirmed_by uuid references public.profiles (id) on delete set null,
  checked_in_at timestamptz,
  cancellation_requested_at timestamptz,
  cancellation_reason text,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  refund_status public.refund_status not null default 'none',
  refund_amount_pence int,
  refunded_at timestamptz,
  refunded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index applications_event_idx on public.applications (event_id, status);
create index applications_user_idx on public.applications (user_id);

create or replace function public.new_payment_reference(p_type public.event_type)
returns text language plpgsql set search_path = public as $$
declare
  prefix text := case p_type when 'games' then 'GN' when 'singles' then 'SN' else 'MM' end;
  ref text;
begin
  loop
    ref := prefix || '-' || to_char(now(), 'MMDD') || '-'
        || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));
    exit when not exists (select 1 from applications where payment_reference = ref);
  end loop;
  return ref;
end;
$$;

-- On insert: validate, set reference and price, apply first-come admission.
create or replace function public.applications_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ev events;
  s settings;
  p profiles;
  taken int;
begin
  select * into ev from events where id = new.event_id for update;
  if ev.id is null or ev.status <> 'published' then
    raise exception 'This event is not open for applications';
  end if;
  if ev.apply_by is not null and now() > ev.apply_by then
    raise exception 'Applications for this event have closed';
  end if;

  select * into p from profiles where id = new.user_id;
  if p.first_name is null or p.last_name is null or p.date_of_birth is null or p.gender is null then
    raise exception 'Please complete your profile before applying';
  end if;
  if p.blocked_at is not null then
    raise exception 'Your account cannot apply for events';
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if new.user_id <> auth.uid() then
      raise exception 'Not allowed';
    end if;
    new.status := 'applied';
    new.invited_at := null;
    new.pay_by := null;
    new.paid_confirmed_at := null;
    new.paid_amount_pence := null;
    new.checked_in_at := null;
    new.refund_status := 'none';
  end if;

  new.payment_reference := public.new_payment_reference(ev.type);
  new.amount_due_pence := ev.price_pence;

  if ev.admission = 'first_come' and new.status = 'applied' then
    select * into s from settings where id;
    select count(*) into taken from applications
      where event_id = ev.id and status in ('invited', 'confirmed', 'attended');
    if taken < ev.capacity then
      new.status := 'invited';
      new.invited_at := now();
      new.pay_by := now() + make_interval(hours => s.payment_window_hours);
    else
      new.status := 'waitlisted';
    end if;
  end if;

  return new;
end;
$$;
create trigger applications_before_insert
  before insert on public.applications
  for each row execute function public.applications_before_insert();

-- On update: only admins change applications; only owners touch money.
create or replace function public.applications_before_update()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_bypass() then
    return new;
  end if;
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  if not public.is_owner() and (
       (new.status = 'confirmed' and old.status not in ('confirmed', 'attended'))
    or new.paid_confirmed_at is distinct from old.paid_confirmed_at
    or new.paid_amount_pence is distinct from old.paid_amount_pence
    or (new.refund_status = 'refunded' and old.refund_status <> 'refunded')
  ) then
    raise exception 'Only owners can confirm payments and refunds';
  end if;
  if new.status = 'invited' and old.status <> 'invited' then
    new.invited_at := now();
    new.pay_by := now() + make_interval(
      hours => (select payment_window_hours from settings where id));
  end if;
  return new;
end;
$$;
create trigger applications_before_update
  before update on public.applications
  for each row execute function public.applications_before_update();

-- Member cancellation: withdraw before paying; after paying, cancel up to the
-- cut-off and a refund becomes due.
create or replace function public.cancel_my_application(p_application_id uuid, p_reason text default null)
returns public.applications language plpgsql security definer set search_path = public as $$
declare
  a applications;
  ev events;
  s settings;
begin
  select * into a from applications
    where id = p_application_id and user_id = auth.uid() for update;
  if a.id is null then
    raise exception 'Booking not found';
  end if;
  select * into ev from events where id = a.event_id;
  select * into s from settings where id;

  perform set_config('app.bypass', 'on', true);
  if a.status in ('applied', 'waitlisted', 'invited') then
    update applications
      set status = 'withdrawn', cancelled_at = now(), cancelled_by = auth.uid(),
          cancellation_reason = p_reason
      where id = a.id returning * into a;
  elsif a.status = 'confirmed' then
    if now() > ev.starts_at - make_interval(hours => s.cancellation_cutoff_hours) then
      raise exception 'It is too late to cancel this booking';
    end if;
    update applications
      set status = 'cancelled', cancellation_requested_at = now(), cancelled_at = now(),
          cancelled_by = auth.uid(), cancellation_reason = p_reason,
          refund_status = 'due',
          refund_amount_pence = coalesce(paid_amount_pence, amount_due_pence)
      where id = a.id returning * into a;
  else
    raise exception 'This booking can no longer be cancelled';
  end if;
  perform set_config('app.bypass', 'off', true);
  return a;
end;
$$;
revoke execute on function public.cancel_my_application(uuid, text) from anon, public;
grant execute on function public.cancel_my_application(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  entity text not null,
  entity_id text,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor_id, entity, entity_id, action, before, after)
  values (
    auth.uid(),
    tg_table_name,
    case when tg_op = 'DELETE' then (to_jsonb(old) ->> 'id') else (to_jsonb(new) ->> 'id') end,
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;
create trigger audit_applications after insert or update on public.applications
  for each row execute function public.audit_row();
create trigger audit_events after insert or update or delete on public.events
  for each row execute function public.audit_row();
create trigger audit_settings after update on public.settings
  for each row execute function public.audit_row();
create trigger audit_questions after insert or update on public.questions
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- Post-event matching (phase 4; tables ready now)
-- ---------------------------------------------------------------------------
create table public.match_picks (
  event_id uuid not null references public.events (id) on delete cascade,
  picker_id uuid not null references public.profiles (id) on delete cascade,
  picked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, picker_id, picked_id),
  check (picker_id <> picked_id)
);

create table public.mutual_matches (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  matched_at timestamptz not null default now(),
  unique (event_id, user_a, user_b),
  check (user_a < user_b)
);

create table public.contact_shares (
  mutual_match_id uuid not null references public.mutual_matches (id) on delete cascade,
  sharer_id uuid not null references public.profiles (id) on delete cascade,
  details jsonb not null,
  shared_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  primary key (mutual_match_id, sharer_id)
);

create or replace function public.match_picks_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from match_picks
             where event_id = new.event_id and picker_id = new.picked_id and picked_id = new.picker_id) then
    insert into mutual_matches (event_id, user_a, user_b)
    values (new.event_id, least(new.picker_id, new.picked_id), greatest(new.picker_id, new.picked_id))
    on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger match_picks_after_insert after insert on public.match_picks
  for each row execute function public.match_picks_after_insert();

create table public.match_suggestions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  score int check (score between 0 and 100),
  reasons jsonb not null default '[]'::jsonb,
  admin_decision text not null default 'pending' check (admin_decision in ('pending', 'approved', 'rejected')),
  model_version text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.member_notes enable row level security;
alter table public.events enable row level security;
alter table public.event_private enable row level security;
alter table public.event_question_sets enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.applications enable row level security;
alter table public.audit_log enable row level security;
alter table public.match_picks enable row level security;
alter table public.mutual_matches enable row level security;
alter table public.contact_shares enable row level security;
alter table public.match_suggestions enable row level security;

-- settings
create policy "settings: signed-in read" on public.settings
  for select to authenticated using (true);
create policy "settings: owners update" on public.settings
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- profiles
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admins update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- member_notes
create policy "member_notes: admins" on public.member_notes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- events
create policy "events: public read" on public.events
  for select to anon, authenticated using (status in ('published', 'closed') or public.is_admin());
create policy "events: admins write" on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- event_private
create policy "event_private: admins" on public.event_private
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "event_private: confirmed guests read" on public.event_private
  for select to authenticated using (
    exists (select 1 from public.applications a
            where a.event_id = event_private.event_id and a.user_id = auth.uid()
              and a.status in ('confirmed', 'attended')));

-- event_question_sets
create policy "event_question_sets: public read" on public.event_question_sets
  for select to anon, authenticated using (true);
create policy "event_question_sets: admins write" on public.event_question_sets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- questions
create policy "questions: signed-in read active" on public.questions
  for select to authenticated using (archived_at is null or public.is_admin());
create policy "questions: admins write" on public.questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- answers
create policy "answers: own" on public.answers
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "answers: admins read" on public.answers
  for select to authenticated using (public.is_admin());

-- applications
create policy "applications: read own or admin" on public.applications
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "applications: members apply" on public.applications
  for insert to authenticated with check (user_id = auth.uid() or public.is_admin());
create policy "applications: admins update" on public.applications
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- audit_log
create policy "audit_log: admins read" on public.audit_log
  for select to authenticated using (public.is_admin());
create policy "audit_log: admins write own entries" on public.audit_log
  for insert to authenticated with check (public.is_admin() and actor_id = auth.uid());

-- match_picks: attendees pick among attendees of the same event
create policy "match_picks: own" on public.match_picks
  for select to authenticated using (picker_id = auth.uid());
create policy "match_picks: attendees insert" on public.match_picks
  for insert to authenticated with check (
    picker_id = auth.uid()
    and exists (select 1 from public.events e where e.id = event_id
                and e.match_picks_enabled and now() < coalesce(e.match_picks_close_at, now()))
    and exists (select 1 from public.applications a where a.event_id = match_picks.event_id
                and a.user_id = auth.uid() and a.status = 'attended')
    and exists (select 1 from public.applications a where a.event_id = match_picks.event_id
                and a.user_id = match_picks.picked_id and a.status = 'attended'));
create policy "match_picks: own delete" on public.match_picks
  for delete to authenticated using (picker_id = auth.uid());

-- mutual_matches: only the two people in the match
create policy "mutual_matches: participants" on public.mutual_matches
  for select to authenticated using (auth.uid() in (user_a, user_b));

-- contact_shares: both people in the match can read; each writes their own
create policy "contact_shares: participants read" on public.contact_shares
  for select to authenticated using (
    exists (select 1 from public.mutual_matches m
            where m.id = mutual_match_id and auth.uid() in (m.user_a, m.user_b)));
create policy "contact_shares: own write" on public.contact_shares
  for all to authenticated using (sharer_id = auth.uid())
  with check (sharer_id = auth.uid() and exists (
    select 1 from public.mutual_matches m
    where m.id = mutual_match_id and auth.uid() in (m.user_a, m.user_b)));

-- match_suggestions: admins only
create policy "match_suggestions: admins" on public.match_suggestions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Storage: private bucket for profile photos, one folder per user
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', false)
on conflict (id) do nothing;

create policy "photos: own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: admins read" on storage.objects
  for select to authenticated using (bucket_id = 'profile-photos' and public.is_admin());
