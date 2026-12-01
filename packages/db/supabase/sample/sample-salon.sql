-- One sample salon for a cloud (non-local) database. SAFE FOR CLOUD: creates no users, no passwords, no bookings.
-- Re-runnable: fixed ids + "on conflict do nothing"; each run adds today's duty if it is missing.
-- Run: psql "<pooler connection>" -f packages/db/supabase/sample/sample-salon.sql   (PGPASSWORD set)
-- Remove before launch: delete from public.shops where id = 'aaaaaaaa-0000-0000-0000-000000000001'; (cascades)

do $$
declare
  tz constant text := 'Asia/Kolkata';
  today date := (now() at time zone tz)::date;
  day_start timestamptz := (today::timestamp + interval '9 hours') at time zone tz;
  day_end timestamptz := (today::timestamp + interval '21 hours') at time zone tz;
  shop uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b1 uuid := 'aaaaaaaa-0000-0000-0000-000000000011';
  b2 uuid := 'aaaaaaaa-0000-0000-0000-000000000012';
  b3 uuid := 'aaaaaaaa-0000-0000-0000-000000000013';
  cut uuid := 'aaaaaaaa-0000-0000-0000-000000000021';
  beard uuid := 'aaaaaaaa-0000-0000-0000-000000000022';
  wash uuid := 'aaaaaaaa-0000-0000-0000-000000000023';
  combo uuid := 'aaaaaaaa-0000-0000-0000-000000000024';
begin
  insert into public.shops (id, slug, name, address, geo, chairs, open_hours, upi_id, rating, photos) values
    (shop, 'sample-salon', 'Sample Salon', 'Kakadeo, Kanpur',
     extensions.st_setsrid(extensions.st_makepoint(80.2960, 26.4760), 4326), 3,
     '{"mon":[["09:00","21:00"]],"tue":[["09:00","21:00"]],"wed":[["09:00","21:00"]],"thu":[["09:00","21:00"]],"fri":[["09:00","21:00"]],"sat":[["09:00","21:00"]],"sun":[["10:00","20:00"]]}',
     'sample@upi', 4.6, '{/shops/style-point.jpg,/shops/style-point-2.jpg}')
  on conflict (id) do nothing;

  insert into public.stations (shop_id, type, count) values (shop, 'wash', 1) on conflict do nothing;

  insert into public.services (id, shop_id, name, price_paise, base_min, buffer_min, station_type, sort) values
    (cut, shop, 'Haircut', 15000, 20, 5, null, 1),
    (beard, shop, 'Beard', 8000, 10, 5, null, 2),
    (wash, shop, 'Hair wash', 6000, 10, 5, 'wash', 3),
    (combo, shop, 'Haircut + Beard', 21000, 30, 5, null, 4)
  on conflict (id) do nothing;

  insert into public.barbers (id, shop_id, name, chair_no) values
    (b1, shop, 'Arjun', 1), (b2, shop, 'Kabir', 2), (b3, shop, 'Ravi', 3)
  on conflict (id) do nothing;

  insert into public.barber_skills (barber_id, service_id)
  select b, s from unnest(array[b1, b2, b3]) b, unnest(array[cut, beard, combo]) s
  union all select b1, wash union all select b2, wash
  on conflict do nothing;

  -- today 09:00–21:00 IST for everyone (the app only books today, M0 scope)
  insert into public.duty_periods (shop_id, barber_id, status, starts_at, ends_at)
  select shop, b, 'on_duty', day_start, day_end from unnest(array[b1, b2, b3]) b
  where not exists (select 1 from public.duty_periods d where d.barber_id = b and d.starts_at = day_start);
end $$;

select s.name, (select count(*) from public.barbers where shop_id = s.id) barbers,
       (select count(*) from public.services where shop_id = s.id) services,
       (select count(*) from public.duty_periods where shop_id = s.id and starts_at::date >= current_date - 1) duty_today
from public.shops s where s.slug = 'sample-salon';
