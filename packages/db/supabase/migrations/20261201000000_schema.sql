-- Schema for Stage 1 (architecture §3, decisions.md §3). Money is integer paise; times are timestamptz (UTC).

create extension if not exists postgis with schema extensions;
create extension if not exists btree_gist with schema extensions;

-- ------------------------------------------------------------------ enums

create type public.app_role as enum ('super_admin', 'owner', 'manager', 'barber', 'customer');
create type public.booking_status as enum ('confirmed', 'arrived', 'in_service', 'completed', 'cancelled', 'no_show'); -- 'held' lives in Redis only
create type public.booking_source as enum ('app', 'walk_in', 'counter');
create type public.duty_status as enum ('on_duty', 'break', 'off');
create type public.event_source as enum ('button', 'voice', 'watchdog', 'system');
create type public.payment_method as enum ('upi', 'cash');
create type public.station_type as enum ('wash', 'facial_room');

-- ------------------------------------------------------------------ people and shops

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text,
  push_subscriptions jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  address text not null default '',
  geo extensions.geography(point, 4326) not null,
  chairs int not null check (chairs > 0),
  open_hours jsonb not null default '{}', -- { "mon": [["09:00","21:00"]], ... } shop-local
  timezone text not null default 'Asia/Kolkata',
  upi_id text,
  google_place_id text,
  photos text[] not null default '{}',
  rating numeric(2, 1) check (rating between 0 and 5),
  is_active boolean not null default true,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index shops_geo_gix on public.shops using gist (geo);

create table public.stations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  type public.station_type not null,
  count int not null check (count >= 0),
  unique (shop_id, type)
);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  -- The barber's own chair: Counter Board lanes are shown in this order (M0-D). Null = no fixed chair (shown last).
  chair_no smallint check (chair_no >= 1),
  speed_factor numeric(3, 2) not null default 1.0 check (speed_factor between 0.75 and 1.30),
  speed_samples int not null default 0,
  is_active boolean not null default true
);
create index barbers_shop_idx on public.barbers (shop_id);
create unique index barbers_chair_uniq on public.barbers (shop_id, chair_no) where is_active and chair_no is not null;

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  shop_id uuid references public.shops (id) on delete cascade, -- null for super_admin / customer
  role public.app_role not null,
  barber_id uuid references public.barbers (id) on delete set null,
  unique nulls not distinct (user_id, shop_id, role)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  price_paise int not null check (price_paise >= 0),
  base_min int not null check (base_min > 0),
  buffer_min int not null default 5 check (buffer_min >= 0),
  station_type public.station_type,
  is_addon_allowed boolean not null default true,
  is_active boolean not null default true,
  sort int not null default 0
);
create index services_shop_idx on public.services (shop_id);

create table public.barber_skills (
  barber_id uuid not null references public.barbers (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (barber_id, service_id)
);

create table public.duty_periods (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  barber_id uuid not null references public.barbers (id) on delete cascade,
  status public.duty_status not null,
  starts_at timestamptz not null,
  ends_at timestamptz, -- null = open-ended
  check (ends_at is null or ends_at > starts_at)
);
create index duty_periods_barber_idx on public.duty_periods (barber_id, starts_at);

-- ------------------------------------------------------------------ bookings

create function public.gen_booking_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('2346789BCDFGHJKMNPQRTVWXY', 1 + floor(random() * 25)::int, 1), '')
  from generate_series(1, 4);
$$;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  code text not null default public.gen_booking_code(),
  customer_id uuid references auth.users (id) on delete set null, -- null for walk-ins
  customer_name text not null default '',
  barber_id uuid references public.barbers (id) on delete set null,
  any_barber boolean not null default true,
  source public.booking_source not null default 'app',
  status public.booking_status not null default 'confirmed',
  slot_start timestamptz not null, -- S_k
  planned_end timestamptz not null, -- end of SOLD time: what the constraint guards (M0-Q1)
  expected_end timestamptz not null, -- live, mutable end (add-ons, watchdog)
  total_paise int not null default 0 check (total_paise >= 0),
  billing_pending boolean not null default false,
  payment_missing boolean not null default false,
  checkin_requested_at timestamptz,
  arrived_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  extensions int not null default 0,
  watchdog_acked_at timestamptz,
  late_moves int not null default 0,
  travel_min int,
  last_notified_delay_min int not null default 0,
  delay_alerts_sent int not null default 0,
  leave_reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (planned_end >= slot_start),

  -- §3.2: Postgres refuses a second booking that overlaps a barber's SOLD time, even if two servers race.
  constraint no_barber_overlap exclude using gist (
    barber_id with =,
    tstzrange(slot_start, planned_end, '[)') with &&
  ) where (barber_id is not null and status in ('confirmed', 'arrived', 'in_service'))
);
create index bookings_shop_day_idx on public.bookings (shop_id, slot_start);
create index bookings_customer_idx on public.bookings (customer_id, slot_start desc);
create index bookings_code_idx on public.bookings (shop_id, code);

create table public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  service_id uuid not null references public.services (id),
  price_paise int not null check (price_paise >= 0), -- snapshot at booking
  planned_min int not null,
  added_mid_chair boolean not null default false
);
create index booking_items_booking_idx on public.booking_items (booking_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  amount_paise int not null check (amount_paise >= 0),
  method public.payment_method not null,
  logged_by uuid references auth.users (id) on delete set null,
  logged_at timestamptz not null default now()
);
create index payments_booking_idx on public.payments (booking_id);

create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  command text not null,
  from_status public.booking_status,
  to_status public.booking_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  source public.event_source not null,
  at timestamptz not null default now()
);
create index booking_events_booking_idx on public.booking_events (booking_id, at);

create table public.day_ledgers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  date date not null, -- shop-local date
  chairs_usable int check (chairs_usable >= 0), -- null = shops.chairs
  keep_open boolean not null default false, -- "Keep day open" (§9.1 Held)
  closed_at timestamptz,
  totals jsonb not null default '{}',
  unique (shop_id, date)
);

-- ------------------------------------------------------------------ new users get a profile

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), new.phone);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
