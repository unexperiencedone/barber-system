-- Database tests (pgTAP), run with `pnpm db:test`. Each test runs in a transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- ---------------------------------------------------------------- the no-double-booking rule (§3.2)
\set raju '\'22222222-0000-0000-0000-000000000001\''
\set vikash '\'22222222-0000-0000-0000-000000000002\''
\set style '\'11111111-0000-0000-0000-000000000001\''

insert into public.bookings (id, shop_id, barber_id, slot_start, planned_end, expected_end)
values ('99999999-0000-0000-0000-000000000001', :style, :raju, '2030-01-01 10:00+05:30', '2030-01-01 10:25+05:30', '2030-01-01 10:25+05:30');

select throws_ok(
  $$ insert into public.bookings (shop_id, barber_id, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
             '2030-01-01 10:20+05:30', '2030-01-01 10:45+05:30', '2030-01-01 10:45+05:30') $$,
  '23P01', null, 'an overlapping booking for the same barber is rejected');

select lives_ok(
  $$ insert into public.bookings (shop_id, barber_id, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
             '2030-01-01 10:25+05:30', '2030-01-01 10:50+05:30', '2030-01-01 10:50+05:30') $$,
  'back-to-back bookings are allowed (half-open ranges)');

select lives_ok(
  $$ insert into public.bookings (shop_id, barber_id, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002',
             '2030-01-01 10:00+05:30', '2030-01-01 10:25+05:30', '2030-01-01 10:25+05:30') $$,
  'the same time with a different barber is allowed');

update public.bookings set status = 'cancelled' where id = '99999999-0000-0000-0000-000000000001';
select lives_ok(
  $$ insert into public.bookings (shop_id, barber_id, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
             '2030-01-01 10:05+05:30', '2030-01-01 10:20+05:30', '2030-01-01 10:20+05:30') $$,
  'a cancelled booking no longer blocks the time');

select lives_ok(
  $$ update public.bookings set expected_end = '2030-01-01 11:30+05:30'
     where barber_id = '22222222-0000-0000-0000-000000000001' and slot_start = '2030-01-01 10:05+05:30' $$,
  'extending expected_end over the next booking is allowed (M0-Q1: add-ons are never rejected)');

-- ---------------------------------------------------------------- schema basics
select col_type_is('public', 'services', 'price_paise', 'integer', 'money is integer paise');
select has_index('public', 'shops', 'shops_geo_gix', 'GIST index on shops.geo');
select throws_ok(
  $$ insert into public.barbers (shop_id, name, chair_no) values ('11111111-0000-0000-0000-000000000001', 'Extra', 1) $$,
  '23505', null, 'two active barbers cannot have the same chair (M0-D)');
select is((select count(*)::int from public.shops), 3, 'seed: three demo shops');

-- ---------------------------------------------------------------- RLS (§6)
set local role anon;
select is((select count(*)::int from public.bookings), 0, 'anon cannot read bookings');
select ok((select count(*) from public.services) > 0, 'anon can browse services (no login needed)');
select is(
  (select count(*)::int from jsonb_array_elements(public.shop_day_state(:style, now() - interval '1 day', now() + interval '1 day') -> 'bookings') e
   where e ->> 'customerName' <> ''),
  0, 'shop_day_state hides customer names from anon');

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.bookings where customer_id <> '33333333-0000-0000-0000-000000000004'), 0,
  'a customer sees only their own bookings');

-- ---------------------------------------------------------------- barber privileges (M0-F): own lane only, no money
reset role;
insert into public.bookings (id, shop_id, barber_id, status, slot_start, planned_end, expected_end) values
  ('99999999-0000-0000-0000-000000000010', :style, :vikash, 'confirmed', '2030-01-02 10:00+05:30', '2030-01-02 10:25+05:30', '2030-01-02 10:25+05:30'),
  ('99999999-0000-0000-0000-000000000011', :style, :raju, 'confirmed', '2030-01-02 10:00+05:30', '2030-01-02 10:25+05:30', '2030-01-02 10:25+05:30');
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-0000-0000-0000-000000000003","role":"authenticated"}'; -- Raju

select is((select count(*)::int from public.payments), 0, 'a barber cannot read payments');
select is((select count(*)::int from public.day_ledgers), 0, 'a barber cannot read day totals');
update public.bookings set status = 'arrived' where id = '99999999-0000-0000-0000-000000000010';
update public.bookings set status = 'arrived' where id = '99999999-0000-0000-0000-000000000011';
select throws_ok(
  $$ insert into public.bookings (shop_id, barber_id, source, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 'walk_in',
             '2030-01-03 10:00+05:30', '2030-01-03 10:25+05:30', '2030-01-03 10:25+05:30') $$,
  '42501', null, 'a barber cannot add a walk-in to another lane');
select lives_ok(
  $$ insert into public.bookings (shop_id, barber_id, source, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', 'walk_in',
             '2030-01-03 10:00+05:30', '2030-01-03 10:25+05:30', '2030-01-03 10:25+05:30') $$,
  'a barber can add a walk-in to their own lane');

reset role;
select is((select status::text from public.bookings where id = '99999999-0000-0000-0000-000000000010'), 'confirmed',
  'a barber cannot change a booking in another lane');
select is((select status::text from public.bookings where id = '99999999-0000-0000-0000-000000000011'), 'arrived',
  'a barber can approve check-in in their own lane');

select * from finish();
rollback;
