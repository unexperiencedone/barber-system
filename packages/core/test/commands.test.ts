import { describe, expect, it } from 'vitest';
import {
  applyChanges,
  bookingCode,
  execute,
  invert,
  type Command,
  type CommandResult,
} from '../src/commands';
import { predictShop } from '../src/predict';
import { minutes } from '../src/time';
import type { ShopState } from '../src/types';
import { at, booking, hhmm, inChairSince, shopState } from './fixtures';

let n = 0;
const ctx = (now: string) => ({
  now: at(now),
  actorId: 'owner',
  source: 'button' as const,
  newId: () => `id${++n}`,
});
const run = (s: ShopState, cmd: Command, now = '16:00') => execute(s, cmd, ctx(now));
const ok = (r: CommandResult) => {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r;
};
const after = (s: ShopState, r: CommandResult) => applyChanges(s, ok(r).changes);
const get = (s: ShopState, id: string) => s.bookings.find((b) => b.id === id)!;

describe('check-in flow (D5)', () => {
  const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
  const s = shopState({ bookings: [b] });

  it('check_in flags the request; reject_check_in clears it; mark_arrived approves', () => {
    const asked = after(s, run(s, { type: 'check_in', bookingId: b.id }, '16:10'));
    expect(get(asked, b.id).checkinRequestedAt).toBe(at('16:10'));
    expect(
      get(after(asked, run(asked, { type: 'reject_check_in', bookingId: b.id })), b.id).checkinRequestedAt,
    ).toBeNull();
    const r = ok(run(asked, { type: 'mark_arrived', bookingId: b.id }, '16:10'));
    expect(get(after(asked, r), b.id)).toMatchObject({
      status: 'arrived',
      arrivedAt: at('16:10'),
      checkinRequestedAt: null,
    });
    expect(r.events[0]).toMatchObject({
      command: 'mark_arrived',
      fromStatus: 'confirmed',
      toStatus: 'arrived',
      actorId: 'owner',
    });
  });

  it('mark_arrived outside the window needs an override; bad states are refused', () => {
    expect(run(s, { type: 'mark_arrived', bookingId: b.id }, '15:00')).toEqual({
      ok: false,
      error: 'outside_window',
    });
    expect(run(s, { type: 'mark_arrived', bookingId: b.id, override: true }, '15:00').ok).toBe(true);
    expect(run(s, { type: 'mark_arrived', bookingId: 'nope' })).toEqual({ ok: false, error: 'not_found' });
    expect(run(s, { type: 'reject_check_in', bookingId: b.id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
    const arrived = shopState({ bookings: [{ ...b, status: 'arrived' }] });
    expect(run(arrived, { type: 'check_in', bookingId: b.id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
  });
});

describe('start (manual "Start next")', () => {
  const b = { ...booking({ barberId: 'raju', start: '16:20', min: 25 }), status: 'arrived' as const };

  it('arrived → in_service; expected end = now + D', () => {
    const s = shopState({ bookings: [b] });
    const next = get(after(s, run(s, { type: 'start', bookingId: b.id }, '16:25')), b.id);
    expect(next).toMatchObject({ status: 'in_service', startedAt: at('16:25') });
    expect(hhmm(next.expectedEnd)).toBe('16:50');
  });

  it('can start with another free barber (Approve → Chair 2 · Vikash)', () => {
    const s = shopState({ bookings: [b] });
    expect(get(after(s, run(s, { type: 'start', bookingId: b.id, barberId: 'vikash' })), b.id).barberId).toBe(
      'vikash',
    );
  });

  it('auto-closes a forgotten session in the same chair, flagged payment missing (§6, B4)', () => {
    const ghost = inChairSince({ barberId: 'raju', start: '15:30', end: '16:00' });
    const s = shopState({ bookings: [ghost, b] });
    const r = ok(run(s, { type: 'start', bookingId: b.id }, '16:20'));
    expect(get(after(s, r), ghost.id)).toMatchObject({
      status: 'completed',
      paymentMissing: true,
      endedAt: at('16:20'),
    });
    expect(r.events.map((e) => [e.command, e.source])).toEqual([
      ['auto_close', 'system'],
      ['start', 'button'],
    ]);
  });

  it('does not auto-close a billing-pending session (B4)', () => {
    const billing = {
      ...inChairSince({ barberId: 'raju', start: '15:30', end: '16:00' }),
      billingPending: true,
    };
    const s = shopState({ bookings: [billing, b] });
    expect(ok(run(s, { type: 'start', bookingId: b.id })).changes).toHaveLength(1);
  });

  it('refuses unqualified, off-duty or not-arrived starts', () => {
    const base = shopState({ bookings: [b] });
    const noSkill = { ...base, barbers: base.barbers.map((x) => ({ ...x, skills: [] })) };
    expect(run(noSkill, { type: 'start', bookingId: b.id })).toEqual({ ok: false, error: 'not_allowed' });
    expect(run(base, { type: 'start', bookingId: b.id }, '22:00')).toEqual({
      ok: false,
      error: 'barber_unavailable',
    });
    const confirmed = shopState({ bookings: [{ ...b, status: 'confirmed' }] });
    expect(run(confirmed, { type: 'start', bookingId: b.id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
  });
});

describe('add_service (never rejected for overlap, M0-Q1)', () => {
  it('mid-chair: extends expected end by ⌈base⌉₅, keeps planned_end (sold time) unchanged', () => {
    const rahul = inChairSince({
      barberId: 'raju',
      start: '15:35',
      end: '16:10',
      services: ['haircut', 'beard'],
    });
    const amit = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ barbers: ['raju'], bookings: [rahul, amit] });
    const next = after(s, run(s, { type: 'add_service', bookingId: rahul.id, serviceId: 'spa' }, '16:02'));
    const r = get(next, rahul.id);
    expect([hhmm(r.expectedEnd), hhmm(r.plannedEnd), r.totalPaise]).toEqual([
      '16:30',
      '16:10',
      15000 + 8000 + 30000,
    ]);
    expect(r.items.at(-1)).toMatchObject({ serviceId: 'spa', addedMidChair: true });
    // Raju has no one to hand Amit to → Amit is predicted at 16:30 (δ 10) instead of the add-on being refused.
    expect(predictShop(next, at('16:02')).predictions[0]).toMatchObject({ bookingId: amit.id, delayMin: 10 });
  });

  it('before start: recomputes the duration with one buffer (Haircut → Haircut + Beard = 35)', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ bookings: [b] });
    expect(
      hhmm(
        get(after(s, run(s, { type: 'add_service', bookingId: b.id, serviceId: 'beard' })), b.id).expectedEnd,
      ),
    ).toBe('16:55');
  });

  it('refuses unknown services, add-ons not allowed mid-chair, missing skills and finished bookings', () => {
    const inChair = inChairSince({ barberId: 'raju', start: '15:35', end: '16:10' });
    const base = shopState({ bookings: [inChair] });
    const noAddon = {
      ...base,
      services: base.services.map((x) => (x.id === 'spa' ? { ...x, isAddonAllowed: false } : x)),
    };
    expect(run(base, { type: 'add_service', bookingId: inChair.id, serviceId: 'nope' })).toEqual({
      ok: false,
      error: 'not_found',
    });
    expect(run(noAddon, { type: 'add_service', bookingId: inChair.id, serviceId: 'spa' })).toEqual({
      ok: false,
      error: 'not_allowed',
    });
    const noSkill = { ...base, barbers: base.barbers.map((x) => ({ ...x, skills: ['haircut'] })) };
    expect(run(noSkill, { type: 'add_service', bookingId: inChair.id, serviceId: 'spa' })).toEqual({
      ok: false,
      error: 'not_allowed',
    });
    const done = shopState({ bookings: [{ ...inChair, status: 'completed' }] });
    expect(run(done, { type: 'add_service', bookingId: inChair.id, serviceId: 'spa' })).toEqual({
      ok: false,
      error: 'not_allowed',
    });
  });
});

describe('walk_in', () => {
  it('first free barber, seated now on the 5-min step, arrived, any_barber', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [inChairSince({ barberId: 'raju', start: '15:40', end: '16:20' })],
    });
    const r = ok(run(s, { type: 'walk_in', serviceIds: ['haircut', 'beard'] }, '16:02'));
    const row = (r.changes[0] as { row: ReturnType<typeof booking> }).row;
    expect(row).toMatchObject({
      barberId: 'vikash',
      status: 'arrived',
      source: 'walk_in',
      anyBarber: true,
      customerName: 'Walk-in',
      totalPaise: 23000,
    });
    expect([hhmm(row.slotStart), hhmm(row.plannedEnd)]).toEqual(['16:05', '16:40']);
    expect(row.code).toMatch(/^[2-9A-Z]{4}$/);
    expect(r.events[0]).toMatchObject({ fromStatus: null, toStatus: 'arrived' });
  });

  it('with a chosen barber it waits for that barber and is not any_barber (B2)', () => {
    const s = shopState({ bookings: [inChairSince({ barberId: 'raju', start: '15:40', end: '16:20' })] });
    const row = (
      ok(run(s, { type: 'walk_in', serviceIds: ['haircut'], barberId: 'raju', customerName: 'Neha' }))
        .changes[0] as { row: ReturnType<typeof booking> }
    ).row;
    expect([row.barberId, row.anyBarber, row.customerName, hhmm(row.slotStart)]).toEqual([
      'raju',
      false,
      'Neha',
      '16:20',
    ]);
  });

  it('no capacity left → refused', () => {
    expect(run(shopState(), { type: 'walk_in', serviceIds: ['haircut'] }, '20:50')).toEqual({
      ok: false,
      error: 'no_capacity',
    });
  });
});

describe('free_chair, complete, ack_overrun, watchdog', () => {
  const session = inChairSince({ barberId: 'raju', start: '15:40', end: '16:15' });
  const s = shopState({ bookings: [session] });

  it('free_chair: billing pending, chair released early, sold time trimmed so it can be resold', () => {
    const freed = get(after(s, run(s, { type: 'free_chair', bookingId: session.id }, '16:05')), session.id);
    expect(freed).toMatchObject({
      status: 'in_service',
      billingPending: true,
      endedAt: at('16:05'),
      expectedEnd: at('16:05'),
      plannedEnd: at('16:05'),
    });
    expect(run(shopState({ bookings: [freed] }), { type: 'free_chair', bookingId: session.id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
  });

  it('complete (Paid & Done): payment row + completed; keeps an earlier chair-free time', () => {
    const r = ok(run(s, { type: 'complete', bookingId: session.id, method: 'upi' }, '16:10'));
    expect(r.changes[1]).toMatchObject({
      table: 'payments',
      op: 'insert',
      row: { amountPaise: 15000, method: 'upi', loggedBy: 'owner' },
    });
    expect(get(after(s, r), session.id)).toMatchObject({ status: 'completed', endedAt: at('16:10') });
    const freed = after(s, run(s, { type: 'free_chair', bookingId: session.id }, '16:05'));
    expect(
      get(
        after(freed, run(freed, { type: 'complete', bookingId: session.id, method: 'cash' }, '16:12')),
        session.id,
      ).endedAt,
    ).toBe(at('16:05'));
  });

  it('ack_overrun records the answer; watchdog extends with source = watchdog', () => {
    expect(
      get(after(s, run(s, { type: 'ack_overrun', bookingId: session.id })), session.id).watchdogAckedAt,
    ).toBe(at('16:00'));
    const r = ok(run(s, { type: 'watchdog', bookingId: session.id }, '16:16'));
    expect(get(after(s, r), session.id)).toMatchObject({ expectedEnd: at('16:20'), extensions: 1 });
    expect(r.events[0]!.source).toBe('watchdog');
    const waiting = shopState({ bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })] });
    const id = waiting.bookings[0]!.id;
    expect(run(waiting, { type: 'watchdog', bookingId: id })).toEqual({ ok: false, error: 'bad_transition' });
    expect(run(waiting, { type: 'ack_overrun', bookingId: id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
  });
});

describe('cancel, no-show, move', () => {
  const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
  const s = shopState({ bookings: [b] });

  it('cancel and mark_no_show follow the state machine', () => {
    expect(get(after(s, run(s, { type: 'cancel', bookingId: b.id })), b.id).status).toBe('cancelled');
    expect(get(after(s, run(s, { type: 'mark_no_show', bookingId: b.id })), b.id).status).toBe('no_show');
    const done = shopState({ bookings: [{ ...b, status: 'completed' }] });
    expect(run(done, { type: 'cancel', bookingId: b.id })).toEqual({ ok: false, error: 'bad_transition' });
  });

  it('move: reassign changes only the barber; late move changes the slot and counts the move', () => {
    expect(
      get(after(s, run(s, { type: 'move', bookingId: b.id, barberId: 'vikash', reason: 'reassign' })), b.id),
    ).toMatchObject({ barberId: 'vikash', slotStart: at('16:20') });
    const moved = get(
      after(
        s,
        run(s, { type: 'move', bookingId: b.id, barberId: 'aman', slotStart: at('16:50'), reason: 'late' }),
      ),
      b.id,
    );
    expect([moved.barberId, hhmm(moved.slotStart), hhmm(moved.plannedEnd), moved.lateMoves]).toEqual([
      'aman',
      '16:50',
      '17:15',
      1,
    ]);
    expect(
      get(
        after(
          s,
          run(s, {
            type: 'move',
            bookingId: b.id,
            barberId: 'aman',
            slotStart: at('16:50'),
            reason: 'shift',
          }),
        ),
        b.id,
      ).lateMoves,
    ).toBe(0);
    expect(run(s, { type: 'move', bookingId: b.id, barberId: 'ghost', reason: 'reassign' })).toEqual({
      ok: false,
      error: 'not_allowed',
    });
  });
});

describe('set_status (duty)', () => {
  it('break for N minutes adds a break period; on_duty ends it', () => {
    const s = shopState({ barbers: ['raju'] });
    const onBreak = after(
      s,
      run(s, { type: 'set_status', barberId: 'raju', status: 'break', minutes: 15 }, '16:00'),
    );
    const br = onBreak.duty.find((d) => d.status === 'break')!;
    expect([hhmm(br.startsAt), hhmm(br.endsAt!)]).toEqual(['16:00', '16:15']);
    const back = after(
      onBreak,
      run(onBreak, { type: 'set_status', barberId: 'raju', status: 'on_duty' }, '16:05'),
    );
    expect(hhmm(back.duty.find((d) => d.status === 'break')!.endsAt!)).toBe('16:05');
    expect(back.duty.filter((d) => d.status === 'on_duty')).toHaveLength(1); // still on the morning shift
  });

  it('off is open-ended; on_duty with no shift running starts one', () => {
    const s = shopState({ barbers: ['raju'], duty: [] });
    const r = ok(run(s, { type: 'set_status', barberId: 'raju', status: 'on_duty' }));
    expect(r.changes[0]).toMatchObject({ op: 'insert', row: { status: 'on_duty', endsAt: null } });
    const off = ok(
      run(shopState({ barbers: ['raju'] }), {
        type: 'set_status',
        barberId: 'raju',
        status: 'off',
        minutes: 30,
      }),
    );
    expect(off.changes[0]).toMatchObject({ op: 'insert', row: { status: 'off', endsAt: at('16:30') } });
    expect(run(s, { type: 'set_status', barberId: 'ghost', status: 'off' })).toEqual({
      ok: false,
      error: 'not_found',
    });
  });
});

describe('undo (5-s window)', () => {
  it('reverses a command within 5 s and logs undo events', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ bookings: [b] });
    const r = ok(run(s, { type: 'cancel', bookingId: b.id }, '16:00'));
    const cancelled = after(s, r);
    const u = ok(
      execute(
        cancelled,
        { type: 'undo', changes: r.changes, at: r.at },
        { ...ctx('16:00'), now: r.at + 4000 },
      ),
    );
    expect(get(after(cancelled, u), b.id).status).toBe('confirmed');
    expect(u.events[0]).toMatchObject({ command: 'undo', fromStatus: 'cancelled', toStatus: 'confirmed' });
    expect(
      execute(
        cancelled,
        { type: 'undo', changes: r.changes, at: r.at },
        { ...ctx('16:00'), now: r.at + 6000 },
      ),
    ).toEqual({ ok: false, error: 'undo_expired' });
  });

  it('undo of an insert deletes the row (walk-in, payment, duty)', () => {
    const s = shopState();
    const r = ok(run(s, { type: 'walk_in', serviceIds: ['haircut'] }));
    const withWalkIn = after(s, r);
    expect(
      after(withWalkIn, { ok: true, changes: invert(r.changes), events: [], at: 0 }).bookings,
    ).toHaveLength(0);
    const d = ok(run(s, { type: 'set_status', barberId: 'raju', status: 'break', minutes: 10 }));
    const back = applyChanges(applyChanges(s, d.changes), invert(d.changes));
    expect(back.duty).toEqual(s.duty);
    const inv = invert([
      {
        table: 'payments',
        op: 'insert',
        row: { id: 'p', bookingId: 'b', amountPaise: 1, method: 'cash', loggedBy: null, loggedAt: 0 },
      },
    ]);
    expect(inv[0]!.op).toBe('delete');
    expect(applyChanges(s, inv)).toEqual(s); // payments are not part of ShopState
    expect(applyChanges(s, invert(invert(d.changes))).duty).toHaveLength(s.duty.length + 1);
  });
});

it('bookingCode is stable, 4 chars, unambiguous alphabet', () => {
  expect(bookingCode('abc')).toBe(bookingCode('abc'));
  expect(bookingCode('abc')).not.toBe(bookingCode('abd'));
  expect(bookingCode('x')).toMatch(/^[2346789BCDFGHJKMNPQRTVWXY]{4}$/);
  expect(minutes(1)).toBe(60_000);
});

describe('book (app booking, architecture §5.1)', () => {
  const cust = (now = '16:00') => ({ ...ctx(now), actorId: 'cust' });
  const book = (s: ShopState, start: string, extra: Partial<Command & { type: 'book' }> = {}) =>
    execute(
      s,
      {
        type: 'book',
        serviceIds: ['haircut'],
        slotStart: at(start),
        customerId: 'cust',
        customerName: 'Asha',
        travelMin: 8,
        ...extra,
      } as Command,
      cust(),
    );

  it('confirms a feasible start for the customer, any barber, with prices snapshotted', () => {
    const s = shopState({ barbers: ['raju', 'vikash'] });
    const r = ok(book(s, '16:20'));
    const row = (r.changes[0] as { row: ReturnType<typeof booking> }).row;
    expect(row).toMatchObject({
      status: 'confirmed',
      source: 'app',
      anyBarber: true,
      customerId: 'cust',
      customerName: 'Asha',
      travelMin: 8,
      totalPaise: 15000,
      arrivedAt: null,
    });
    expect([hhmm(row.slotStart), hhmm(row.plannedEnd), hhmm(row.expectedEnd)]).toEqual([
      '16:20',
      '16:45',
      '16:45',
    ]);
    expect(r.events[0]).toMatchObject({ command: 'book', fromStatus: null, toStatus: 'confirmed' });
  });

  it('rejects a start that is no longer free, off the grid, or inside the lead time', () => {
    const s = shopState({
      barbers: ['raju'],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })],
    });
    expect(book(s, '16:20')).toEqual({ ok: false, error: 'no_capacity' });
    expect(book(s, '16:55')).toEqual({ ok: false, error: 'no_capacity' }); // not on the 10-min grid
    expect(book(s, '16:00')).toEqual({ ok: false, error: 'no_capacity' }); // lead time
  });

  it('only the customer books for themself, and only real services', () => {
    const s = shopState();
    expect(
      execute(
        s,
        {
          type: 'book',
          serviceIds: ['haircut'],
          slotStart: at('16:20'),
          customerId: 'cust',
          customerName: '',
          travelMin: null,
        },
        ctx('16:00'),
      ),
    ).toEqual({ ok: false, error: 'not_allowed' });
    expect(book(s, '16:20', { serviceIds: ['nope'] })).toEqual({ ok: false, error: 'not_found' });
    expect(book(s, '16:20', { serviceIds: [] })).toEqual({ ok: false, error: 'not_found' });
  });

  it("another customer's hold blocks that barber; the holder keeps the held barber", () => {
    const base = shopState({ barbers: ['raju', 'vikash'] });
    const hold = { shopId: base.shop.id, barberId: 'vikash', slotStart: at('16:20'), expiresAt: at('16:02') };
    const mine = ok(book({ ...base, holds: [{ ...hold, customerId: 'cust' }] }, '16:20'));
    expect((mine.changes[0] as { row: ReturnType<typeof booking> }).row.barberId).toBe('vikash');
    const theirs = ok(book({ ...base, holds: [{ ...hold, customerId: 'other' }] }, '16:20'));
    expect((theirs.changes[0] as { row: ReturnType<typeof booking> }).row.barberId).toBe('raju');
    const onlyOne = shopState({ barbers: ['vikash'] });
    expect(book({ ...onlyOne, holds: [{ ...hold, customerId: 'other' }] }, '16:20')).toEqual({
      ok: false,
      error: 'no_capacity',
    });
  });
});

describe('add_service fit mode (customer, before the start)', () => {
  const fit = (bookingId: string, serviceId: string) =>
    ({ type: 'add_service', bookingId, serviceId, fit: true }) as const;

  it('fits: the sold time grows too (Haircut 25 → Haircut + Beard 35), same start and barber', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ barbers: ['raju'], bookings: [b] });
    const r = get(after(s, run(s, fit(b.id, 'beard'))), b.id);
    expect([hhmm(r.slotStart), hhmm(r.plannedEnd), hhmm(r.expectedEnd), r.barberId]).toEqual([
      '16:20',
      '16:55',
      '16:55',
      'raju',
    ]);
    expect(r.totalPaise).toBe(15000 + 8000);
  });

  it('refuses instead of pushing the next customer back', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const next = booking({ barberId: 'raju', start: '16:45', min: 25 });
    const s = shopState({ barbers: ['raju'], bookings: [b, next] });
    expect(run(s, fit(b.id, 'beard'))).toEqual({ ok: false, error: 'no_capacity' });
  });

  it('only before the start, only while confirmed, and not the same service twice', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ barbers: ['raju'], bookings: [b] });
    expect(run(s, fit(b.id, 'beard'), '16:20')).toEqual({ ok: false, error: 'not_allowed' });
    expect(run(s, fit(b.id, 'haircut'))).toEqual({ ok: false, error: 'not_allowed' });
    const arrived = shopState({ barbers: ['raju'], bookings: [{ ...b, status: 'arrived' }] });
    expect(run(arrived, fit(b.id, 'beard'))).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe('on_my_way (customer running late, informational)', () => {
  it('records an event, changes nothing; refused once checked in or seated', () => {
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({ barbers: ['raju'], bookings: [b] });
    const r = ok(run(s, { type: 'on_my_way', bookingId: b.id }, '16:25'));
    expect(r.changes).toEqual([]);
    expect(r.events).toMatchObject([
      { command: 'on_my_way', fromStatus: 'confirmed', toStatus: 'confirmed' },
    ]);
    const asked = shopState({ barbers: ['raju'], bookings: [{ ...b, checkinRequestedAt: at('16:24') }] });
    expect(run(asked, { type: 'on_my_way', bookingId: b.id })).toEqual({
      ok: false,
      error: 'bad_transition',
    });
  });
});

describe('addableServices', () => {
  it('lists only services that fit before the next customer; nothing once started', async () => {
    const { addableServices } = await import('../src/commands');
    const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const roomy = shopState({ barbers: ['raju'], bookings: [b] });
    expect(addableServices(roomy, b.id, at('16:00')).map((s) => s.id)).toContain('beard');
    const next = booking({ barberId: 'raju', start: '16:45', min: 25 });
    const tight = shopState({ barbers: ['raju'], bookings: [b, next] });
    expect(addableServices(tight, b.id, at('16:00'))).toEqual([]);
    expect(addableServices(roomy, b.id, at('16:20'))).toEqual([]);
    expect(addableServices(roomy, 'nope', at('16:00'))).toEqual([]);
  });
});
