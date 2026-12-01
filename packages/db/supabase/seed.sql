-- Demo data for local development. LOCAL ONLY: demo users have a known password.
--
-- Three shops near Kakadeo, Kanpur so "free near you" has data. Style Point Salon follows the kickoff brief:
-- 4 chairs, 1 wash basin, 1 facial room, barbers Raju / Vikash / Aman, Haircut ₹150 20m, Beard ₹80 10m,
-- Hair wash ₹60 10m, Facial ₹400 40m (buffers 5 / 5 / 5 / 10, decision B6).
--
-- Today's bookings and duty are placed RELATIVE TO THE MOMENT YOU SEED, and today's opening hours are a window
-- around that moment (other days are 09:00–21:00). So the Home, tracker and Counter screens always show a live
-- day. Re-run `pnpm db:reset` to refresh it.
--
-- Staff sign in with phone OTP (test codes in config.jsonc): owner 919000000001, manager 919000000002,
-- barber Raju 919000000003, all code 123456. Dev sign-in (email + password "demo-password"):
-- owner@demo.local, customer@demo.local, admin@demo.local.

do $$
declare
  tz constant text := 'Asia/Kolkata';
  local_now timestamp := now() at time zone tz;
  today date := local_now::date;
  dow text := lower(to_char(local_now, 'Dy'));
  -- the 10-minute grid mark at or after now (IST is UTC+5:30, so UTC and local 10-min marks coincide)
  g timestamptz := date_bin('10 minutes', now(), timestamptz '2000-01-01') + interval '10 minutes';
  open_from text := to_char(greatest(local_now - interval '3 hours', today::timestamp), 'HH24:MI');
  open_to text := to_char(least(local_now + interval '9 hours', today::timestamp + interval '23 hours 59 minutes'), 'HH24:MI');
  week jsonb := '{"mon":[["09:00","21:00"]],"tue":[["09:00","21:00"]],"wed":[["09:00","21:00"]],"thu":[["09:00","21:00"]],"fri":[["09:00","21:00"]],"sat":[["09:00","21:00"]],"sun":[["10:00","20:00"]]}';
  hours jsonb := jsonb_set(week, array[dow], jsonb_build_array(jsonb_build_array(open_from, open_to)));
  day_start timestamptz := (today::timestamp) at time zone tz;
  day_end timestamptz := (today::timestamp + interval '1 day') at time zone tz;

  -- fixed ids so URLs stay stable across resets
  style uuid := '11111111-0000-0000-0000-000000000001';
  looks uuid := '11111111-0000-0000-0000-000000000002';
  royal uuid := '11111111-0000-0000-0000-000000000003';
  raju uuid := '22222222-0000-0000-0000-000000000001';
  vikash uuid := '22222222-0000-0000-0000-000000000002';
  aman uuid := '22222222-0000-0000-0000-000000000003';
  imran uuid := '22222222-0000-0000-0000-000000000004';
  sonu uuid := '22222222-0000-0000-0000-000000000005';
  deepak uuid := '22222222-0000-0000-0000-000000000006';
  owner_u uuid := '33333333-0000-0000-0000-000000000001';
  manager_u uuid := '33333333-0000-0000-0000-000000000002';
  barber_u uuid := '33333333-0000-0000-0000-000000000003';
  customer_u uuid := '33333333-0000-0000-0000-000000000004';
  admin_u uuid := '33333333-0000-0000-0000-000000000005';
  s_cut uuid := '44444444-0000-0000-0000-000000000001';
  s_beard uuid := '44444444-0000-0000-0000-000000000002';
  s_wash uuid := '44444444-0000-0000-0000-000000000003';
  s_facial uuid := '44444444-0000-0000-0000-000000000004';
  l_cut uuid := '44444444-0000-0000-0000-000000000011';
  l_beard uuid := '44444444-0000-0000-0000-000000000012';
  r_cut uuid := '44444444-0000-0000-0000-000000000021';
  r_beard uuid := '44444444-0000-0000-0000-000000000022';
  tracked uuid := '55555555-0000-0000-0000-000000000001'; -- the demo customer's live booking (tracker)
  b uuid;
begin
  -- ---------------------------------------------------------------- users (auth + profile via trigger)
  insert into auth.users (instance_id, id, aud, role, email, phone, encrypted_password, email_confirmed_at, phone_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change, phone_change)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, u.phone,
    extensions.crypt('demo-password', extensions.gen_salt('bf')), now(), case when u.phone is not null then now() end,
    '{"provider":"email","providers":["email","phone"]}', jsonb_build_object('full_name', u.name), now(), now(), '', '', '', '', ''
  from (values
    (owner_u, 'owner@demo.local', '919000000001', 'Ramesh (owner)'),
    (manager_u, 'manager@demo.local', '919000000002', 'Sunita (manager)'),
    (barber_u, 'raju@demo.local', '919000000003', 'Raju'),
    (customer_u, 'customer@demo.local', null, 'Demo Customer'),
    (admin_u, 'admin@demo.local', null, 'Field Admin')
  ) as u (id, email, phone, name);

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
  from auth.users u where u.id in (owner_u, manager_u, barber_u, customer_u, admin_u);

  -- ---------------------------------------------------------------- shops
  insert into public.shops (id, slug, name, address, geo, chairs, open_hours, upi_id, rating, photos) values
    (style, 'style-point', 'Style Point Salon', 'Kakadeo, Kanpur', extensions.st_setsrid(extensions.st_makepoint(80.2990, 26.4790), 4326), 4, hours, 'stylepoint@upi', 4.5, '{/shops/style-point.jpg,/shops/style-point-2.jpg}'),
    (looks, 'looks-unisex', 'Looks Unisex Salon', 'Kakadeo, Kanpur', extensions.st_setsrid(extensions.st_makepoint(80.2895, 26.4705), 4326), 3, hours, 'looks@upi', 4.2, '{/shops/looks-unisex.jpg}'),
    (royal, 'royal-hair', 'Royal Hair Studio', 'Swaroop Nagar, Kanpur', extensions.st_setsrid(extensions.st_makepoint(80.3070, 26.4850), 4326), 2, hours, 'royal@upi', 4.0, '{/shops/royal-hair.jpg}');
  -- photos: Pexels stand-ins (apps/web/public/shops/CREDITS.md) until each salon uploads its own

  insert into public.stations (shop_id, type, count) values
    (style, 'wash', 1), (style, 'facial_room', 1), (looks, 'wash', 1);

  insert into public.services (id, shop_id, name, price_paise, base_min, buffer_min, station_type, sort) values
    (s_cut, style, 'Haircut', 15000, 20, 5, null, 1),
    (s_beard, style, 'Beard', 8000, 10, 5, null, 2),
    (s_wash, style, 'Hair wash', 6000, 10, 5, 'wash', 3),
    (s_facial, style, 'Facial', 40000, 40, 10, 'facial_room', 4),
    (l_cut, looks, 'Haircut', 12000, 20, 5, null, 1),
    (l_beard, looks, 'Beard', 7000, 10, 5, null, 2),
    (r_cut, royal, 'Haircut', 10000, 20, 5, null, 1),
    (r_beard, royal, 'Beard', 6000, 10, 5, null, 2);

  -- chair_no = the barber's own chair; Style Point's chair 4 has no fixed barber.
  insert into public.barbers (id, shop_id, name, chair_no) values
    (raju, style, 'Raju', 1), (vikash, style, 'Vikash', 2), (aman, style, 'Aman', 3),
    (imran, looks, 'Imran', 1), (sonu, looks, 'Sonu', 2), (deepak, royal, 'Deepak', 1);

  insert into public.barber_skills (barber_id, service_id) values
    (raju, s_cut), (raju, s_beard), (raju, s_wash), (raju, s_facial),
    (vikash, s_cut), (vikash, s_beard), (vikash, s_wash),
    (aman, s_cut), (aman, s_beard), (aman, s_facial),
    (imran, l_cut), (imran, l_beard), (sonu, l_cut), (sonu, l_beard),
    (deepak, r_cut), (deepak, r_beard);

  insert into public.memberships (user_id, shop_id, role, barber_id) values
    (owner_u, style, 'owner', null),
    (manager_u, style, 'manager', null),
    (barber_u, style, 'barber', raju),
    (customer_u, null, 'customer', null),
    (admin_u, null, 'super_admin', null);

  -- ---------------------------------------------------------------- today's duty (all on shift; Aman on a break now)
  insert into public.duty_periods (shop_id, barber_id, status, starts_at, ends_at)
  select shop, barber, 'on_duty', day_start, day_end
  from (values (style, raju), (style, vikash), (style, aman), (looks, imran), (looks, sonu), (royal, deepak)) v (shop, barber);
  insert into public.duty_periods (shop_id, barber_id, status, starts_at, ends_at)
  values (style, aman, 'break', g - interval '15 minutes', g + interval '10 minutes');

  -- ---------------------------------------------------------------- today's live bookings at Style Point
  -- Raju: two customers already done earlier today (the barber's "My work today"; paid, so the cashbook has rows)
  insert into public.bookings (shop_id, customer_name, barber_id, any_barber, source, status, slot_start, planned_end, expected_end, total_paise, arrived_at, started_at, ended_at)
  values (style, 'Vivek', raju, false, 'walk_in', 'completed', g - interval '80 minutes', g - interval '60 minutes', g - interval '60 minutes', 15000, g - interval '80 minutes', g - interval '80 minutes', g - interval '61 minutes'),
         (style, 'Karan', raju, false, 'walk_in', 'completed', g - interval '55 minutes', g - interval '45 minutes', g - interval '45 minutes', 8000, g - interval '55 minutes', g - interval '55 minutes', g - interval '46 minutes');
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min)
  select x.id, case x.customer_name when 'Vivek' then s_cut else s_beard end, x.total_paise, case x.customer_name when 'Vivek' then 20 else 10 end
  from public.bookings x where x.shop_id = style and x.customer_name in ('Vivek', 'Karan');
  insert into public.payments (booking_id, amount_paise, method, logged_by, logged_at)
  select x.id, x.total_paise, case x.customer_name when 'Vivek' then 'cash' else 'upi' end::public.payment_method, owner_u, x.ended_at
  from public.bookings x where x.shop_id = style and x.customer_name in ('Vivek', 'Karan');

  -- Raju: Rahul (walk-in) in the chair, 15 min left
  insert into public.bookings (shop_id, customer_name, barber_id, any_barber, source, status, slot_start, planned_end, expected_end, total_paise, arrived_at, started_at)
  values (style, 'Rahul', raju, false, 'walk_in', 'in_service', g - interval '20 minutes', g + interval '15 minutes', g + interval '15 minutes', 23000, g - interval '22 minutes', g - interval '20 minutes')
  returning id into b;
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (b, s_cut, 15000, 20), (b, s_beard, 8000, 10);

  -- Vikash: free; Sanjay has arrived for g+10 (Beard)
  insert into public.bookings (shop_id, customer_name, barber_id, status, slot_start, planned_end, expected_end, total_paise, arrived_at)
  values (style, 'Sanjay', vikash, 'arrived', g + interval '10 minutes', g + interval '25 minutes', g + interval '25 minutes', 8000, now())
  returning id into b;
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (b, s_beard, 8000, 10);

  -- Vikash: Amit at g+30 tapped "I'm here" and waits for the counter to approve
  insert into public.bookings (shop_id, customer_name, barber_id, status, slot_start, planned_end, expected_end, total_paise, checkin_requested_at)
  values (style, 'Amit', vikash, 'confirmed', g + interval '30 minutes', g + interval '55 minutes', g + interval '55 minutes', 15000, now())
  returning id into b;
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (b, s_cut, 15000, 20);

  -- Raju: the demo customer's Cut + Beard at g+50 (8 min travel) → the tracker at /b/55555555-…
  insert into public.bookings (id, shop_id, code, customer_id, customer_name, barber_id, status, slot_start, planned_end, expected_end, total_paise, travel_min)
  values (tracked, style, '4K7Q', customer_u, 'Demo Customer', raju, 'confirmed', g + interval '50 minutes', g + interval '85 minutes', g + interval '85 minutes', 23000, 8);
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (tracked, s_cut, 15000, 20), (tracked, s_beard, 8000, 10);

  -- ---------------------------------------------------------------- history: the demo customer's previous visits (Rebook) + cashbook
  insert into public.bookings (shop_id, code, customer_id, customer_name, barber_id, status, slot_start, planned_end, expected_end, total_paise, arrived_at, started_at, ended_at)
  values (style, 'P2RM', customer_u, 'Demo Customer', vikash, 'completed', now() - interval '7 days', now() - interval '7 days' + interval '35 minutes', now() - interval '7 days' + interval '35 minutes', 23000,
          now() - interval '7 days', now() - interval '7 days', now() - interval '7 days' + interval '33 minutes')
  returning id into b;
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (b, s_cut, 15000, 20), (b, s_beard, 8000, 10);
  insert into public.payments (booking_id, amount_paise, method, logged_by, logged_at) values (b, 23000, 'upi', owner_u, now() - interval '7 days' + interval '34 minutes');

  insert into public.bookings (shop_id, code, customer_id, customer_name, barber_id, status, slot_start, planned_end, expected_end, total_paise, arrived_at, started_at, ended_at)
  values (looks, 'L8WQ', customer_u, 'Demo Customer', imran, 'completed', now() - interval '14 days', now() - interval '14 days' + interval '25 minutes', now() - interval '14 days' + interval '25 minutes', 12000,
          now() - interval '14 days', now() - interval '14 days', now() - interval '14 days' + interval '24 minutes')
  returning id into b;
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min) values (b, l_cut, 12000, 20);
  insert into public.payments (booking_id, amount_paise, method, logged_at) values (b, 12000, 'cash', now() - interval '14 days' + interval '25 minutes');

  -- Looks Unisex and Royal: one session each in the chair, so their free times differ
  insert into public.bookings (shop_id, customer_name, barber_id, any_barber, source, status, slot_start, planned_end, expected_end, total_paise, arrived_at, started_at)
  values (looks, 'Walk-in', imran, false, 'walk_in', 'in_service', g - interval '10 minutes', g + interval '15 minutes', g + interval '15 minutes', 12000, g - interval '10 minutes', g - interval '10 minutes'),
         (royal, 'Walk-in', deepak, false, 'walk_in', 'in_service', g - interval '5 minutes', g + interval '30 minutes', g + interval '30 minutes', 10000, g - interval '5 minutes', g - interval '5 minutes');
  insert into public.booking_items (booking_id, service_id, price_paise, planned_min)
  select x.id, case x.shop_id when looks then l_cut else r_cut end, x.total_paise, 20
  from public.bookings x where x.shop_id in (looks, royal) and x.status = 'in_service';
end;
$$;
