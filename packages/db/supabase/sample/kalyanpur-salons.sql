-- Five sample salons around Kanpur University (CSJMU, Kalyanpur) for design work on a cloud database.
-- SAFE FOR CLOUD: creates no users, no passwords, no bookings. Names are made up; each sits on a street with real
-- salons but ≥100 m from any of them, so none hides a Google-listed salon (the 60 m de-dupe in core places.ts).
-- Re-runnable: fixed ids + "on conflict do nothing"; each run adds duty for today and the next 6 days if missing.
-- Run: psql "<pooler connection>" -f packages/db/supabase/sample/kalyanpur-salons.sql   (PGPASSWORD set)
-- Remove before launch: delete from public.shops where id::text like 'bbbbbbbb-%'; (cascades)

do $$
declare
  tz constant text := 'Asia/Kolkata';
  week constant text[] := array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  shop jsonb;
  b jsonb;
  s jsonb;
  sid uuid; -- this shop (named apart from the shop_id columns)
  d date;
  hours jsonb;
  day_start timestamptz;
  day_end timestamptz;
  shops constant jsonb := $json$[
    {"n": 1, "slug": "campus-cuts", "name": "Campus Cuts", "address": "Keshavpuram, near Kanpur University",
     "lat": 26.4905, "lng": 80.2675, "chairs": 2, "rating": 4.4, "upi": "campuscuts@upi",
     "photos": ["/shops/royal-hair.jpg"],
     "hours": {"mon": [["09:00","21:00"]], "tue": [["09:00","21:00"]], "wed": [["09:00","21:00"]], "thu": [["09:00","21:00"]],
               "fri": [["09:00","21:00"]], "sat": [["09:00","21:00"]], "sun": [["10:00","19:00"]]},
     "stations": {},
     "services": [["Haircut", 12000, 20, null], ["Beard", 6000, 10, null], ["Head massage", 8000, 15, null]],
     "barbers": [{"name": "Imran"}, {"name": "Sonu"}]},

    {"n": 2, "slug": "the-fade-room", "name": "The Fade Room", "address": "Keshavpuram, Kalyanpur",
     "lat": 26.4895, "lng": 80.2645, "chairs": 3, "rating": 4.7, "upi": "faderoom@upi",
     "photos": ["/shops/style-point-2.jpg", "/shops/style-point.jpg"],
     "hours": {"mon": [["10:00","22:00"]], "tue": [["10:00","22:00"]], "wed": [["10:00","22:00"]], "thu": [["10:00","22:00"]],
               "fri": [["10:00","22:00"]], "sat": [["10:00","22:00"]], "sun": [["10:00","22:00"]]},
     "stations": {"wash": 1},
     "services": [["Haircut", 20000, 25, null], ["Beard", 10000, 15, null], ["Hair colour", 45000, 40, null],
                  ["Hair wash", 7000, 10, "wash"]],
     "barbers": [{"name": "Vikram"}, {"name": "Faizan"}, {"name": "Deepak", "from": "14:00"}]},

    {"n": 3, "slug": "kalyanpur-grooming-studio", "name": "Kalyanpur Grooming Studio", "address": "Purana Shivali Road, Kalyanpur",
     "lat": 26.4972, "lng": 80.2580, "chairs": 4, "rating": 4.6, "upi": "groomingstudio@upi",
     "photos": ["/shops/looks-unisex.jpg"],
     "hours": {"mon": [["09:30","21:30"]], "tue": [["09:30","21:30"]], "wed": [["09:30","21:30"]], "thu": [["09:30","21:30"]],
               "fri": [["09:30","21:30"]], "sat": [["09:30","21:30"]], "sun": [["09:30","21:30"]]},
     "stations": {"wash": 1, "facial_room": 1},
     "services": [["Haircut", 18000, 25, null], ["Beard", 9000, 10, null], ["Facial", 45000, 35, "facial_room"],
                  ["Hair wash", 8000, 10, "wash"]],
     "barbers": [{"name": "Neha"}, {"name": "Rohit"}, {"name": "Sameer"}, {"name": "Pooja", "break": ["13:00","13:45"]}]},

    {"n": 4, "slug": "gents-point", "name": "Gents Point", "address": "Cylinder Chauraha, Keshavpuram",
     "lat": 26.4875, "lng": 80.2690, "chairs": 1, "rating": 4.1, "upi": null,
     "photos": ["/shops/style-point.jpg"],
     "hours": {"mon": [["08:00","20:00"]], "tue": [["08:00","20:00"]], "wed": [["08:00","20:00"]], "thu": [["08:00","20:00"]],
               "fri": [["08:00","20:00"]], "sat": [["08:00","20:00"]], "sun": [["08:00","13:00"]]},
     "stations": {},
     "services": [["Haircut", 8000, 20, null], ["Beard", 4000, 10, null], ["Shave", 5000, 15, null]],
     "barbers": [{"name": "Ramesh"}]},

    {"n": 5, "slug": "mint-and-mane", "name": "Mint & Mane Unisex Salon", "address": "Keshav Vatika Road, Awas Vikas",
     "lat": 26.4888, "lng": 80.2600, "chairs": 3, "rating": 4.8, "upi": "mintandmane@upi",
     "photos": ["/shops/looks-unisex.jpg", "/shops/royal-hair.jpg"],
     "hours": {"tue": [["11:00","21:00"]], "wed": [["11:00","21:00"]], "thu": [["11:00","21:00"]],
               "fri": [["11:00","21:00"]], "sat": [["10:00","21:00"]], "sun": [["10:00","21:00"]]},
     "stations": {"wash": 1, "facial_room": 1},
     "services": [["Haircut", 30000, 30, null], ["Beard", 15000, 15, null], ["Facial", 70000, 40, "facial_room"],
                  ["Hair spa", 60000, 45, "wash"]],
     "barbers": [{"name": "Aisha"}, {"name": "Karan"}, {"name": "Meera"}]}
  ]$json$;
begin
  for shop in select * from jsonb_array_elements(shops) loop
    sid := format('bbbbbbbb-%s-0000-0000-000000000000', lpad(shop->>'n', 4, '0'))::uuid;

    insert into public.shops (id, slug, name, address, geo, chairs, open_hours, upi_id, rating, photos) values
      (sid, shop->>'slug', shop->>'name', shop->>'address',
       extensions.st_setsrid(extensions.st_makepoint((shop->>'lng')::float8, (shop->>'lat')::float8), 4326),
       (shop->>'chairs')::int, shop->'hours', shop->>'upi', (shop->>'rating')::numeric,
       array(select jsonb_array_elements_text(shop->'photos')))
    on conflict (id) do nothing;

    insert into public.stations (shop_id, type, count)
    select sid, k::public.station_type, v::int from jsonb_each_text(shop->'stations') t (k, v)
    on conflict do nothing;

    -- services ...0000000000NN (sort NN), barbers ...00000000010N (chair N); every barber does every service
    for i in 0 .. jsonb_array_length(shop->'services') - 1 loop
      s := shop->'services'->i;
      insert into public.services (id, shop_id, name, price_paise, base_min, buffer_min, station_type, sort) values
        (format('bbbbbbbb-%s-0000-0000-%s', lpad(shop->>'n', 4, '0'), lpad((i + 1)::text, 12, '0'))::uuid, sid,
         s->>0, (s->>1)::int, (s->>2)::int, 5, (s->>3)::public.station_type, i + 1)
      on conflict (id) do nothing;
    end loop;

    for i in 0 .. jsonb_array_length(shop->'barbers') - 1 loop
      insert into public.barbers (id, shop_id, name, chair_no) values
        (format('bbbbbbbb-%s-0000-0000-%s', lpad(shop->>'n', 4, '0'), lpad((101 + i)::text, 12, '0'))::uuid, sid,
         shop->'barbers'->i->>'name', i + 1)
      on conflict (id) do nothing;
    end loop;

    insert into public.barber_skills (barber_id, service_id)
    select bb.id, sv.id from public.barbers bb cross join public.services sv
    where bb.shop_id = sid and sv.shop_id = sid
    on conflict do nothing;

    -- duty: the shop's hours for today and the next 6 days (the app only books today, M0 scope)
    for d in select generate_series((now() at time zone tz)::date, (now() at time zone tz)::date + 6, interval '1 day')::date loop
      hours := shop->'hours'->(week[extract(dow from d)::int + 1])->0;
      continue when hours is null; -- closed that day
      day_end := (d + (hours->>1)::time) at time zone tz;
      for i in 0 .. jsonb_array_length(shop->'barbers') - 1 loop
        b := shop->'barbers'->i;
        day_start := (d + coalesce(b->>'from', hours->>0)::time) at time zone tz;
        insert into public.duty_periods (shop_id, barber_id, status, starts_at, ends_at)
        select sid, br.id, 'on_duty', day_start, day_end
        from public.barbers br
        where br.id = format('bbbbbbbb-%s-0000-0000-%s', lpad(shop->>'n', 4, '0'), lpad((101 + i)::text, 12, '0'))::uuid
          and not exists (select 1 from public.duty_periods p where p.barber_id = br.id and p.starts_at = day_start);
        if b ? 'break' then
          insert into public.duty_periods (shop_id, barber_id, status, starts_at, ends_at)
          select sid, br.id, 'break', (d + (b->'break'->>0)::time) at time zone tz, (d + (b->'break'->>1)::time) at time zone tz
          from public.barbers br
          where br.id = format('bbbbbbbb-%s-0000-0000-%s', lpad(shop->>'n', 4, '0'), lpad((101 + i)::text, 12, '0'))::uuid
            and not exists (select 1 from public.duty_periods p where p.barber_id = br.id and p.status = 'break'
                            and p.starts_at = (d + (b->'break'->>0)::time) at time zone tz);
        end if;
      end loop;
    end loop;
  end loop;
end $$;

select s.name, s.chairs,
       (select count(*) from public.barbers where shop_id = s.id) barbers,
       (select count(*) from public.services where shop_id = s.id) services,
       (select count(*) from public.duty_periods where shop_id = s.id and starts_at >= now() - interval '1 day') duty_rows
from public.shops s where s.id::text like 'bbbbbbbb-%' order by s.name;
