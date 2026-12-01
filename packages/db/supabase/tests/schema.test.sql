-- Database tests (pgTAP), run with `pnpm db:test`. Each test runs in a transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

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

-- ---------------------------------------------------------------- customers write only through commands (T18)
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok(
  $$ insert into public.bookings (shop_id, customer_id, slot_start, planned_end, expected_end)
     values ('11111111-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000004',
             '2030-01-04 10:00+05:30', '2030-01-04 10:25+05:30', '2030-01-04 10:25+05:30') $$,
  '42501', null, 'a customer cannot insert a booking directly');
update public.bookings set total_paise = 0 where customer_id = '33333333-0000-0000-0000-000000000004';
select throws_ok(
  $$ select public.apply_changes('11111111-0000-0000-0000-000000000001', '[]', '[]') $$,
  '42501', null, 'only the server (secret key) may call apply_changes');
reset role;
select ok((select bool_and(total_paise > 0) from public.bookings where customer_id = '33333333-0000-0000-0000-000000000004'),
  'a customer cannot change their own booking directly');

-- ---------------------------------------------------------------- apply_changes (T16)
set local role service_role;
select lives_ok($$ select public.apply_changes('11111111-0000-0000-0000-000000000001',
  '[{"table":"bookings","op":"insert","row":{"id":"99999999-0000-0000-0000-000000000020","code":"ZZ22",
     "barber_id":"22222222-0000-0000-0000-000000000002","status":"confirmed","source":"app",
     "slot_start":"2030-01-05T04:30:00.000Z","planned_end":"2030-01-05T04:55:00.000Z","expected_end":"2030-01-05T04:55:00.000Z",
     "total_paise":15000,"items":[{"service_id":"44444444-0000-0000-0000-000000000001","price_paise":15000,"planned_min":20,"added_mid_chair":false}]}}]',
  '[{"id":"99999999-0000-0000-0000-000000000021","booking_id":"99999999-0000-0000-0000-000000000020","command":"book",
     "from_status":null,"to_status":"confirmed","actor_id":null,"source":"button","at":"2030-01-05T04:00:00.000Z"}]') $$,
  'apply_changes inserts a booking with its items and event');
select is((select count(*)::int from public.booking_items where booking_id = '99999999-0000-0000-0000-000000000020'), 1,
  'booking items are written with the booking');
select is((select command from public.booking_events where booking_id = '99999999-0000-0000-0000-000000000020'), 'book',
  'the audit event is written in the same transaction');
select lives_ok($$ select public.apply_changes('11111111-0000-0000-0000-000000000001',
  '[{"table":"bookings","op":"update","id":"99999999-0000-0000-0000-000000000020","before":{"status":"confirmed"},"after":{"status":"arrived"}}]', '[]') $$,
  'an update applies when the before values still match');
select throws_ok($$ select public.apply_changes('11111111-0000-0000-0000-000000000001',
  '[{"table":"bookings","op":"update","id":"99999999-0000-0000-0000-000000000020","before":{"status":"confirmed"},"after":{"status":"cancelled"}}]', '[]') $$,
  '40001', null, 'a stale update is refused (someone changed the row first)');
select throws_ok($$ select public.apply_changes('11111111-0000-0000-0000-000000000001',
  '[{"table":"bookings","op":"insert","row":{"id":"99999999-0000-0000-0000-000000000022","code":"ZZ23",
     "barber_id":"22222222-0000-0000-0000-000000000002","status":"confirmed","source":"app",
     "slot_start":"2030-01-05T04:40:00.000Z","planned_end":"2030-01-05T05:05:00.000Z","expected_end":"2030-01-05T05:05:00.000Z"}}]', '[]') $$,
  '23P01', null, 'apply_changes still hits the no-double-booking rule');
select is((select shop_id::text from public.bookings where id = '99999999-0000-0000-0000-000000000020'),
  '11111111-0000-0000-0000-000000000001', 'inserted rows are scoped to the shop passed in');
reset role;

-- ---------------------------------------------------------------- day auto-close (§9.1)
set local role service_role;
select public.close_day('11111111-0000-0000-0000-000000000001', '2030-01-05');
select public.close_day('11111111-0000-0000-0000-000000000001', '2030-01-05');
reset role;
select is((select count(*)::int from public.day_ledgers where shop_id = '11111111-0000-0000-0000-000000000001'
  and date = '2030-01-05' and closed_at is not null), 1, 'close_day closes a day once (idempotent)');
select ok((select totals ? 'revenuePaise' from public.day_ledgers where shop_id = '11111111-0000-0000-0000-000000000001'
  and date = '2030-01-05'), 'close_day snapshots the cashbook totals');

select * from finish();
rollback;
