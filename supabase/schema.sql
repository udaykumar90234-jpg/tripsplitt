-- =====================================================================
-- TripSplit database schema for Supabase (PostgreSQL)
-- How to use: Supabase dashboard > SQL Editor > New query > paste this whole file > Run.
-- Safe to run on a fresh project. All money is stored as integer minor units (paise / cents).
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  currency text not null default 'INR' check (currency in ('INR','USD','EUR','GBP')),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  status text not null default 'open' check (status in ('open','closed')),
  is_demo boolean not null default false,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- user_id is NULL for "guest" members who have no account (display_name is then required)
create table if not exists public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  display_name text,
  role text not null default 'member' check (role in ('admin','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id),
  check (left_at is null or left_at >= joined_at),
  check (user_id is not null or display_name is not null)
);

-- Each stop stores the travel mode used to ARRIVE at it from the previous stop (= the "segment").
-- position is a double so a stop can be inserted between two others with one row update.
create table if not exists public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  position double precision not null,
  arrival_at timestamptz,
  departure_at timestamptz,
  notes text,
  travel_mode text not null default 'car' check (travel_mode in ('car','bus','train','flight','bike','walk')),
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (departure_at is null or arrival_at is null or departure_at >= arrival_at)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  amount_minor bigint not null check (amount_minor > 0),
  category text not null check (category in ('stay','food','transport','activities','shopping','other')),
  spent_at timestamptz not null,
  payer_member_id uuid not null references public.trip_members(id),
  split_method text not null check (split_method in ('equal','exact')),
  is_fixed boolean not null default false,
  fixed_kind text,
  notes text,
  created_by uuid references public.profiles(id),
  created_by_name text,
  version integer not null default 1,   -- optimistic locking: concurrent edits are detected
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expense_participants (
  expense_id uuid not null references public.expenses(id) on delete cascade,
  member_id uuid not null references public.trip_members(id),
  share_minor bigint not null check (share_minor >= 0),
  admin_override boolean not null default false,
  primary key (expense_id, member_id)
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  actor_id uuid default auth.uid(),
  actor_name text,
  text text not null,
  created_at timestamptz not null default now()
);

-- ---------- indexes ----------
create index if not exists idx_members_trip on public.trip_members(trip_id);
create index if not exists idx_members_user on public.trip_members(user_id);
create index if not exists idx_stops_trip_pos on public.route_stops(trip_id, position);
create index if not exists idx_expenses_trip_date on public.expenses(trip_id, spent_at);
create index if not exists idx_participants_member on public.expense_participants(member_id);
create index if not exists idx_activity_trip on public.activity_log(trip_id, created_at desc);

-- ---------- helper functions (SECURITY DEFINER so RLS policies can use them without recursion) ----------
create or replace function public.is_trip_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trip_members where trip_id = t and user_id = auth.uid());
$$;
create or replace function public.is_trip_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trip_members where trip_id = t and user_id = auth.uid() and role = 'admin');
$$;
create or replace function public.trip_is_open(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and status = 'open');
$$;
create or replace function public.shares_trip_with(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from trip_members a join trip_members b on a.trip_id = b.trip_id
    where a.user_id = auth.uid() and b.user_id = u);
$$;
create or replace function public.can_edit_expense(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from expenses x
    where x.id = e and trip_is_open(x.trip_id) and (x.created_by = auth.uid() or is_trip_admin(x.trip_id)));
$$;

-- ---------- triggers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','trips','trip_members','route_stops','expenses'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop; end $$;

-- new auth user -> profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- new trip -> creator becomes ADMIN member
create or replace function public.add_creator_as_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into trip_members (trip_id, user_id, role) values (new.id, new.created_by, 'admin');
  return new;
end $$;
drop trigger if exists trg_trip_creator on public.trips;
create trigger trg_trip_creator after insert on public.trips for each row execute function public.add_creator_as_admin();

-- a trip must always keep at least one active admin
create or replace function public.keep_one_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (new.role <> 'admin' or new.left_at is not null) then
    if not exists (select 1 from trip_members where trip_id = old.trip_id and id <> old.id and role = 'admin' and left_at is null) then
      raise exception 'A trip needs at least one active admin.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_keep_admin on public.trip_members;
create trigger trg_keep_admin before update on public.trip_members for each row execute function public.keep_one_admin();

-- currency cannot change once expenses exist
create or replace function public.lock_currency() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.currency <> old.currency and exists (select 1 from expenses where trip_id = old.id) then
    raise exception 'The currency cannot be changed after expenses exist.';
  end if;
  return new;
end $$;
drop trigger if exists trg_lock_currency on public.trips;
create trigger trg_lock_currency before update on public.trips for each row execute function public.lock_currency();

-- LATE JOINER / EARLY LEAVER RULE (enforced in the database too):
-- a member can only be in an expense if spent_at is inside [joined_at, left_at], unless an ADMIN sets admin_override.
create or replace function public.check_participant_eligibility() returns trigger
language plpgsql security definer set search_path = public as $$
declare e expenses; m trip_members;
begin
  select * into e from expenses where id = new.expense_id;
  select * into m from trip_members where id = new.member_id;
  if m.trip_id is distinct from e.trip_id then raise exception 'Member does not belong to this trip.'; end if;
  if e.spent_at < m.joined_at or (m.left_at is not null and e.spent_at > m.left_at) then
    if not new.admin_override then
      raise exception '% was not on the trip at that time. An admin can include them explicitly.', coalesce(m.display_name, 'This member');
    end if;
    if not is_trip_admin(e.trip_id) then raise exception 'Only an admin can include a member outside their time on the trip.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_participant_eligibility on public.expense_participants;
create trigger trg_participant_eligibility before insert on public.expense_participants for each row execute function public.check_participant_eligibility();

-- SPLIT MUST ADD UP: checked at COMMIT, so the expense and its shares can be written in any order.
create or replace function public.check_expense_split() returns trigger language plpgsql as $$
declare eid uuid; amt bigint; s bigint;
begin
  if tg_table_name = 'expenses' then eid := new.id; else eid := coalesce(new.expense_id, old.expense_id); end if;
  select amount_minor into amt from expenses where id = eid;
  if amt is null then return null; end if; -- expense was deleted
  select coalesce(sum(share_minor), 0) into s from expense_participants where expense_id = eid;
  if s <> amt then raise exception 'Shares (%) must add up to the expense amount (%).', s, amt; end if;
  return null;
end $$;
drop trigger if exists trg_split_sum_exp on public.expenses;
create constraint trigger trg_split_sum_exp after insert or update on public.expenses
  deferrable initially deferred for each row execute function public.check_expense_split();
drop trigger if exists trg_split_sum_part on public.expense_participants;
create constraint trigger trg_split_sum_part after insert or update or delete on public.expense_participants
  deferrable initially deferred for each row execute function public.check_expense_split();

-- ---------- RPC: join a trip with its 6-character code (records the joining time) ----------
create or replace function public.join_trip(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t trips;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  select * into t from trips where join_code = upper(trim(p_code));
  if not found then raise exception 'Invalid join code. Check the code and try again.'; end if;
  if exists (select 1 from trip_members where trip_id = t.id and user_id = auth.uid()) then return t.id; end if;
  if t.status = 'closed' then raise exception 'This trip is closed, so new members cannot join.'; end if;
  insert into trip_members (trip_id, user_id, role, joined_at) values (t.id, auth.uid(), 'member', now());
  insert into activity_log (trip_id, actor_name, text)
    values (t.id, (select name from profiles where id = auth.uid()), 'joined the trip');
  return t.id;
end $$;

-- ---------- RPC: save an expense + its shares in ONE transaction, with optimistic locking ----------
-- Runs with the caller's rights, so Row Level Security still applies.
create or replace function public.save_expense(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare eid uuid := nullif(p->>'id', '')::uuid; tid uuid := (p->>'trip_id')::uuid; n integer; part jsonb;
begin
  if eid is null then
    eid := gen_random_uuid();
    insert into expenses (id, trip_id, title, amount_minor, category, spent_at, payer_member_id, split_method,
                          is_fixed, fixed_kind, notes, created_by, created_by_name)
    values (eid, tid, p->>'title', (p->>'amount_minor')::bigint, p->>'category', (p->>'spent_at')::timestamptz,
            (p->>'payer_member_id')::uuid, p->>'split_method', coalesce((p->>'is_fixed')::boolean, false),
            nullif(p->>'fixed_kind', ''), nullif(p->>'notes', ''), auth.uid(), p->>'created_by_name');
  else
    update expenses set title = p->>'title', amount_minor = (p->>'amount_minor')::bigint, category = p->>'category',
           spent_at = (p->>'spent_at')::timestamptz, payer_member_id = (p->>'payer_member_id')::uuid,
           split_method = p->>'split_method', is_fixed = coalesce((p->>'is_fixed')::boolean, false),
           fixed_kind = nullif(p->>'fixed_kind', ''), notes = nullif(p->>'notes', ''), version = version + 1
     where id = eid and version = (p->>'version')::integer;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'CONFLICT'; end if;  -- someone else saved first (or no permission)
    delete from expense_participants where expense_id = eid;
  end if;
  for part in select * from jsonb_array_elements(p->'participants') loop
    insert into expense_participants (expense_id, member_id, share_minor, admin_override)
    values (eid, (part->>'member_id')::uuid, (part->>'share_minor')::bigint, coalesce((part->>'override')::boolean, false));
  end loop;
  return eid;
end $$;

revoke execute on function public.join_trip(text) from public, anon;
revoke execute on function public.save_expense(jsonb) from public, anon;
grant execute on function public.join_trip(text) to authenticated;
grant execute on function public.save_expense(jsonb) to authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.route_stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_participants enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.shares_trip_with(id));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists trips_select on public.trips;
create policy trips_select on public.trips for select to authenticated using (created_by = auth.uid() or public.is_trip_member(id));
drop policy if exists trips_insert on public.trips;
create policy trips_insert on public.trips for insert to authenticated with check (created_by = auth.uid());
drop policy if exists trips_update on public.trips;
create policy trips_update on public.trips for update to authenticated using (public.is_trip_admin(id)) with check (public.is_trip_admin(id));
drop policy if exists trips_delete on public.trips;
create policy trips_delete on public.trips for delete to authenticated using (public.is_trip_admin(id));

drop policy if exists members_select on public.trip_members;
create policy members_select on public.trip_members for select to authenticated using (public.is_trip_member(trip_id));
drop policy if exists members_insert on public.trip_members;
create policy members_insert on public.trip_members for insert to authenticated with check (public.is_trip_admin(trip_id));
drop policy if exists members_update on public.trip_members;
create policy members_update on public.trip_members for update to authenticated using (public.is_trip_admin(trip_id)) with check (public.is_trip_admin(trip_id));

drop policy if exists stops_select on public.route_stops;
create policy stops_select on public.route_stops for select to authenticated using (public.is_trip_member(trip_id));
drop policy if exists stops_write on public.route_stops;
create policy stops_write on public.route_stops for all to authenticated
  using (public.is_trip_member(trip_id) and public.trip_is_open(trip_id))
  with check (public.is_trip_member(trip_id) and public.trip_is_open(trip_id));

drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated using (public.is_trip_member(trip_id));
drop policy if exists expenses_insert on public.expenses;
create policy expenses_insert on public.expenses for insert to authenticated
  with check (public.is_trip_member(trip_id) and public.trip_is_open(trip_id) and created_by = auth.uid());
drop policy if exists expenses_update on public.expenses;
create policy expenses_update on public.expenses for update to authenticated
  using (public.can_edit_expense(id)) with check (public.is_trip_member(trip_id));
drop policy if exists expenses_delete on public.expenses;
create policy expenses_delete on public.expenses for delete to authenticated using (public.can_edit_expense(id));

drop policy if exists participants_select on public.expense_participants;
create policy participants_select on public.expense_participants for select to authenticated
  using (exists (select 1 from expenses e where e.id = expense_id and public.is_trip_member(e.trip_id)));
drop policy if exists participants_write on public.expense_participants;
create policy participants_write on public.expense_participants for all to authenticated
  using (public.can_edit_expense(expense_id)) with check (public.can_edit_expense(expense_id));

drop policy if exists activity_select on public.activity_log;
create policy activity_select on public.activity_log for select to authenticated using (public.is_trip_member(trip_id));
drop policy if exists activity_insert on public.activity_log;
create policy activity_insert on public.activity_log for insert to authenticated with check (public.is_trip_member(trip_id));

-- ---------- Realtime (live updates for every member) ----------
do $$ declare t text; begin
  foreach t in array array['trips','trip_members','route_stops','expenses','activity_log'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop; end $$;
