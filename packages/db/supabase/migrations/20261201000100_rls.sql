-- Row-level security (architecture §6). Every table is filtered through memberships via has_role().
-- Mirrors the privilege list in packages/core/src/access.ts (decision M0-F); change both together.
--   Customers: read active shops / services / barber names; read and write only their own bookings.
--   Barber:    read own shop; act only on their own lane (start, add-on, paid & done, approve check-in,
--              walk-ins into their lane, own breaks). Never reads payments or day totals.
--   Manager:   the whole counter and day close; no shop settings.
--   Owner:     everything in their shop, incl. prices, staff, UPI id and opening hours (M0-E).
--   Super admin: everything.

-- ------------------------------------------------------------------ helpers

/** True if the signed-in user has one of `p_roles` in the shop, or is a super admin. */
create function public.has_role(p_shop_id uuid, p_roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid())
      and (m.role = 'super_admin' or (m.shop_id = p_shop_id and m.role = any (p_roles)))
  );
$$;

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id = (select auth.uid()) and m.role = 'super_admin');
$$;

/** The barber row linked to the signed-in barber in this shop (null if none). */
create function public.my_barber_id(p_shop_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.barber_id from public.memberships m
  where m.user_id = (select auth.uid()) and m.shop_id = p_shop_id and m.role = 'barber'
  limit 1;
$$;

/** Shop of a booking (for child-table policies). */
create function public.booking_shop(p_booking_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b.shop_id from public.bookings b where b.id = p_booking_id;
$$;

/** Lane (barber) of a booking, for barber-scoped policies on child tables. */
create function public.booking_barber(p_booking_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b.barber_id from public.bookings b where b.id = p_booking_id;
$$;

/** True if the signed-in barber owns the lane this booking is in. */
create function public.is_my_lane(p_booking_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.booking_barber(p_booking_id) = public.my_barber_id(public.booking_shop(p_booking_id));
$$;

create function public.is_my_booking(p_booking_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bookings b where b.id = p_booking_id and b.customer_id = (select auth.uid()));
$$;

-- ------------------------------------------------------------------ enable RLS everywhere

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.stations enable row level security;
alter table public.barbers enable row level security;
alter table public.memberships enable row level security;
alter table public.services enable row level security;
alter table public.barber_skills enable row level security;
alter table public.duty_periods enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.payments enable row level security;
alter table public.booking_events enable row level security;
alter table public.day_ledgers enable row level security;

-- ------------------------------------------------------------------ profiles: own row only

create policy profiles_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ------------------------------------------------------------------ public catalogue (browse without login, D3)

create policy shops_read on public.shops for select to anon, authenticated
  using (is_active or public.has_role(id, '{owner,manager,barber}'));
create policy shops_create on public.shops for insert to authenticated with check (public.is_super_admin());
create policy shops_owner_update on public.shops for update to authenticated
  using (public.has_role(id, '{owner}')) with check (public.has_role(id, '{owner}'));
create policy shops_delete on public.shops for delete to authenticated using (public.is_super_admin());

create policy stations_read on public.stations for select to anon, authenticated using (true);
create policy stations_write on public.stations for all to authenticated
  using (public.has_role(shop_id, '{owner,manager}')) with check (public.has_role(shop_id, '{owner,manager}'));

create policy barbers_read on public.barbers for select to anon, authenticated using (true);
create policy barbers_owner_write on public.barbers for all to authenticated
  using (public.has_role(shop_id, '{owner}')) with check (public.has_role(shop_id, '{owner}'));

create policy services_read on public.services for select to anon, authenticated
  using (is_active or public.has_role(shop_id, '{owner,manager,barber}'));
create policy services_owner_write on public.services for all to authenticated
  using (public.has_role(shop_id, '{owner}')) with check (public.has_role(shop_id, '{owner}'));

create policy barber_skills_read on public.barber_skills for select to anon, authenticated using (true);
create policy barber_skills_owner_write on public.barber_skills for all to authenticated
  using (public.has_role((select b.shop_id from public.barbers b where b.id = barber_id), '{owner}'))
  with check (public.has_role((select b.shop_id from public.barbers b where b.id = barber_id), '{owner}'));

-- ------------------------------------------------------------------ staff

create policy memberships_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role(shop_id, '{owner}'));
create policy memberships_owner_write on public.memberships for all to authenticated
  using (public.has_role(shop_id, '{owner}') and role <> 'super_admin')
  with check (public.has_role(shop_id, '{owner}') and role <> 'super_admin');

create policy duty_read on public.duty_periods for select to authenticated
  using (public.has_role(shop_id, '{owner,manager,barber}'));
create policy duty_write on public.duty_periods for all to authenticated
  using (public.has_role(shop_id, '{owner,manager}') or barber_id = public.my_barber_id(shop_id))
  with check (public.has_role(shop_id, '{owner,manager}') or barber_id = public.my_barber_id(shop_id));

-- ------------------------------------------------------------------ bookings

create policy bookings_read on public.bookings for select to authenticated
  using (customer_id = (select auth.uid()) or public.has_role(shop_id, '{owner,manager,barber}'));
create policy bookings_customer_insert on public.bookings for insert to authenticated
  with check (customer_id = (select auth.uid()) and source = 'app' and status = 'confirmed');
create policy bookings_staff_insert on public.bookings for insert to authenticated
  with check (
    public.has_role(shop_id, '{owner,manager}')
    or (source = 'walk_in' and barber_id = public.my_barber_id(shop_id)) -- a barber's walk-in, own lane
  );
create policy bookings_update on public.bookings for update to authenticated
  using (
    customer_id = (select auth.uid())
    or public.has_role(shop_id, '{owner,manager}')
    or (barber_id = public.my_barber_id(shop_id) and status in ('confirmed', 'arrived', 'in_service'))
  )
  with check (
    customer_id = (select auth.uid())
    or public.has_role(shop_id, '{owner,manager}')
    or barber_id = public.my_barber_id(shop_id)
  );

create policy booking_items_read on public.booking_items for select to authenticated
  using (public.is_my_booking(booking_id) or public.has_role(public.booking_shop(booking_id), '{owner,manager,barber}'));
create policy booking_items_write on public.booking_items for all to authenticated
  using (public.is_my_booking(booking_id) or public.has_role(public.booking_shop(booking_id), '{owner,manager}') or public.is_my_lane(booking_id))
  with check (public.is_my_booking(booking_id) or public.has_role(public.booking_shop(booking_id), '{owner,manager}') or public.is_my_lane(booking_id));

-- Money: owner and manager only. A barber may log Paid & Done on their own lane but never reads payments (M0-F).
create policy payments_read on public.payments for select to authenticated
  using (public.is_my_booking(booking_id) or public.has_role(public.booking_shop(booking_id), '{owner,manager}'));
create policy payments_staff_insert on public.payments for insert to authenticated
  with check (public.has_role(public.booking_shop(booking_id), '{owner,manager}') or public.is_my_lane(booking_id));
create policy payments_staff_delete on public.payments for delete to authenticated -- 5-s Undo of Paid & Done
  using (public.has_role(public.booking_shop(booking_id), '{owner,manager}'));

create policy events_read on public.booking_events for select to authenticated
  using (public.has_role(public.booking_shop(booking_id), '{owner,manager,barber}'));
create policy events_insert on public.booking_events for insert to authenticated
  with check (public.is_my_booking(booking_id) or public.has_role(public.booking_shop(booking_id), '{owner,manager,barber}'));

create policy ledgers_read on public.day_ledgers for select to authenticated -- holds day totals (money)
  using (public.has_role(shop_id, '{owner,manager}'));
create policy ledgers_write on public.day_ledgers for all to authenticated
  using (public.has_role(shop_id, '{owner,manager}')) with check (public.has_role(shop_id, '{owner,manager}'));

-- ------------------------------------------------------------------ shop day state for core

/**
 * Everything packages/core needs to compute slots for one shop over [p_from, p_to), with other customers'
 * details removed: names, codes and ids are visible only to shop staff or to the booking's own customer.
 * Security definer so signed-out browsing (D3) can still compute free slots without reading bookings.
 */
create function public.shop_day_state(p_shop_id uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (
    select * from public.shops where id = p_shop_id and (is_active or public.has_role(id, '{owner,manager,barber}'))
  ),
  staff as (select public.has_role(p_shop_id, '{owner,manager,barber}') as yes),
  ledger as (
    select d.* from public.day_ledgers d, s
    where d.shop_id = s.id and d.date = (p_from at time zone s.timezone)::date
  )
  select jsonb_build_object(
    'shop', jsonb_build_object(
      'id', s.id, 'slug', s.slug, 'name', s.name, 'address', s.address, 'timezone', s.timezone,
      'chairs', coalesce((select chairs_usable from ledger), s.chairs), 'open_hours', s.open_hours,
      'lat', extensions.st_y(s.geo::extensions.geometry), 'lng', extensions.st_x(s.geo::extensions.geometry),
      'rating', s.rating, 'upi_id', case when (select yes from staff) then s.upi_id end,
      'keep_open', coalesce((select keep_open from ledger), false)
    ),
    'stations', coalesce((select jsonb_object_agg(st.type, st.count) from public.stations st where st.shop_id = s.id), '{}'),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sv.id, 'name', sv.name, 'pricePaise', sv.price_paise, 'baseMin', sv.base_min, 'bufferMin', sv.buffer_min,
        'stationType', sv.station_type, 'isAddonAllowed', sv.is_addon_allowed) order by sv.sort)
      from public.services sv where sv.shop_id = s.id and sv.is_active), '[]'),
    'barbers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'name', b.name, 'chairNo', b.chair_no, 'speedFactor', b.speed_factor,
        'skills', coalesce((select jsonb_agg(k.service_id) from public.barber_skills k where k.barber_id = b.id), '[]')) order by b.chair_no nulls last, b.name)
      from public.barbers b where b.shop_id = s.id and b.is_active), '[]'),
    'duty', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'barberId', d.barber_id, 'status', d.status, 'startsAt', d.starts_at, 'endsAt', d.ends_at))
      from public.duty_periods d
      where d.shop_id = s.id and d.starts_at < p_to and (d.ends_at is null or d.ends_at > p_from)), '[]'),
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', bk.id, 'shopId', bk.shop_id,
        'code', case when visible then bk.code else '' end,
        'customerId', case when visible then bk.customer_id end,
        'customerName', case when visible then bk.customer_name else '' end,
        'travelMin', case when visible then bk.travel_min end,
        'barberId', bk.barber_id, 'anyBarber', bk.any_barber, 'source', bk.source, 'status', bk.status,
        'slotStart', bk.slot_start, 'plannedEnd', bk.planned_end, 'expectedEnd', bk.expected_end,
        'totalPaise', bk.total_paise, 'billingPending', bk.billing_pending, 'paymentMissing', bk.payment_missing,
        'checkinRequestedAt', bk.checkin_requested_at, 'arrivedAt', bk.arrived_at, 'startedAt', bk.started_at,
        'endedAt', bk.ended_at, 'extensions', bk.extensions, 'watchdogAckedAt', bk.watchdog_acked_at,
        'lateMoves', bk.late_moves, 'lastNotifiedDelayMin', bk.last_notified_delay_min,
        'delayAlertsSent', bk.delay_alerts_sent, 'leaveReminderSentAt', bk.leave_reminder_sent_at,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object('serviceId', i.service_id, 'pricePaise', i.price_paise,
            'plannedMin', i.planned_min, 'addedMidChair', i.added_mid_chair))
          from public.booking_items i where i.booking_id = bk.id), '[]')
      ) order by bk.slot_start)
      from (
        select x.*, ((select yes from staff) or x.customer_id = (select auth.uid())) as visible
        from public.bookings x
        where x.shop_id = s.id and x.slot_start < p_to
          and (x.slot_start >= p_from or x.status in ('confirmed', 'arrived', 'in_service'))
      ) bk), '[]')
  )
  from s;
$$;

grant execute on function public.shop_day_state(uuid, timestamptz, timestamptz) to anon, authenticated;

/** Active shops within `p_radius_km` of a point, nearest first (Home "free near you" candidates, §3.5). */
create function public.shops_near(p_lat double precision, p_lng double precision, p_radius_km double precision)
returns table (id uuid, slug text, name text, lat double precision, lng double precision, distance_km double precision, rating numeric)
language sql stable set search_path = '' as $$
  select s.id, s.slug, s.name,
    extensions.st_y(s.geo::extensions.geometry), extensions.st_x(s.geo::extensions.geometry),
    extensions.st_distance(s.geo, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography) / 1000,
    s.rating
  from public.shops s
  where s.is_active
    and extensions.st_dwithin(s.geo, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography, p_radius_km * 1000)
  order by 6;
$$;

grant execute on function public.shops_near(double precision, double precision, double precision) to anon, authenticated;
