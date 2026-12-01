import { describe, expect, it } from 'vitest';
import { withParams } from '../src/config';
import { assignBarber, earliestSlot, findSlots, holdBarber, nextFree, pinState } from '../src/slots';
import { minutes } from '../src/time';
import { at, booking, breakFor, hhmm, inChairSince, onDuty, shopState } from './fixtures';

const starts = (slots: { start: number }[], n = 4) => slots.slice(0, n).map((s) => hhmm(s.start));

describe('slots (§3.2)', () => {
  it('starts on the 10-min grid, at least `lead` minutes from now', () => {
    const s = shopState({ barbers: ['raju'] });
    expect(starts(findSlots(s, ['haircut'], at('16:01')))).toEqual(['16:20', '16:30', '16:40', '16:50']);
    expect(starts(findSlots(s, ['haircut'], at('16:00')))).toEqual(['16:10', '16:20', '16:30', '16:40']);
  });

  it('a slot must end by closing time (B8)', () => {
    const s = shopState({ barbers: ['raju'] });
    expect(findSlots(s, ['haircut'], at('20:20')).map((x) => hhmm(x.start))).toEqual(['20:30']); // 20:30 + 25 ≤ 21:00
    expect(findSlots(s, ['facial'], at('20:20'))).toEqual([]);
  });

  it('overlap: no start that overlaps the barber’s booked or predicted time', () => {
    const s = shopState({
      barbers: ['raju'],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })],
    });
    // 16:10 + 25 = 16:35 overlaps 16:20; 16:20–16:40 is taken; 16:50 is the first free start.
    expect(starts(findSlots(s, ['haircut'], at('16:00')), 2)).toEqual(['16:50', '17:00']);
  });

  it('break in the middle of a slot: starts whose interval touches the break are skipped', () => {
    const s = shopState({ barbers: ['raju'], duty: [onDuty('raju'), breakFor('raju', '16:30', '17:00')] });
    expect(starts(findSlots(s, ['haircut'], at('16:00')), 3)).toEqual(['17:00', '17:10', '17:20']);
  });

  it('station limit: one facial room → never two facials at once', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 50, services: ['facial'] })],
    });
    const facial = findSlots(s, ['facial'], at('16:00')).filter((x) => x.start < at('17:10'));
    expect(facial.map((x) => hhmm(x.start))).toEqual([]); // 16:10 would overlap 16:20–17:10 too
    expect(hhmm(earliestSlot(s, ['facial'], at('16:00'), at('16:00'))!.start)).toBe('17:10');
    expect(
      findSlots(shopState({ shop: { ...shopState().shop, stations: {} } }), ['facial'], at('16:00')),
    ).toEqual([]);
  });

  it('chairs limit lanes: 3 barbers, 2 chairs → a third concurrent session is refused', () => {
    const base = shopState();
    const s = {
      ...base,
      shop: { ...base.shop, chairs: 2 },
      bookings: [
        booking({ barberId: 'raju', start: '16:20', min: 25 }),
        booking({ barberId: 'vikash', start: '16:20', min: 25 }),
      ],
    };
    const at1620 = findSlots(s, ['haircut'], at('16:00')).find((x) => x.start === at('16:20'));
    expect(at1620).toBeUndefined();
  });

  it('skills: only barbers who can do every service are offered', () => {
    const base = shopState({ barbers: ['raju', 'vikash'] });
    const s = {
      ...base,
      barbers: base.barbers.map((b) => (b.id === 'vikash' ? { ...b, skills: ['haircut'] } : b)),
    };
    expect(findSlots(s, ['facial'], at('16:00'))[0]!.barberIds).toEqual(['raju']);
    expect(() => findSlots(s, ['unknown'], at('16:00'))).toThrow();
  });

  it('holds: another customer’s live hold blocks that start; my own does not', () => {
    const s = shopState({
      barbers: ['raju'],
      holds: [
        {
          shopId: 'shop',
          barberId: 'raju',
          slotStart: at('16:20'),
          customerId: 'other',
          expiresAt: at('16:02'),
        },
      ],
    });
    expect(starts(findSlots(s, ['haircut'], at('16:00')), 2)).toEqual(['16:10', '16:30']);
    expect(starts(findSlots(s, ['haircut'], at('16:00'), undefined, { customerId: 'other' }), 2)).toEqual([
      '16:10',
      '16:20',
    ]);
    expect(starts(findSlots(s, ['haircut'], at('16:03')), 2)).toEqual(['16:20', '16:30']); // hold expired
  });

  it('starts no earlier than the current session’s expected end (F_b)', () => {
    const s = shopState({
      barbers: ['raju'],
      bookings: [inChairSince({ barberId: 'raju', start: '15:50', end: '16:35' })],
    });
    expect(starts(findSlots(s, ['haircut'], at('16:00')), 1)).toEqual(['16:40']);
  });

  it('watchdog pause: no instant bookings within 60 min for a paused barber', () => {
    const ghost = { ...inChairSince({ barberId: 'raju', start: '15:00', end: '16:05' }), extensions: 5 };
    const s = shopState({ barbers: ['raju'], bookings: [ghost] });
    expect(starts(findSlots(s, ['haircut'], at('16:00')), 1)).toEqual(['17:00']);
    const acked = { ...ghost, watchdogAckedAt: at('15:55') };
    expect(starts(findSlots({ ...s, bookings: [acked] }, ['haircut'], at('16:00')), 1)).toEqual(['16:10']);
  });

  it('lead, grid and barber filter are overridable (walk-ins use lead 0, 5-min grid)', () => {
    const s = shopState();
    const opts = { leadMin: 0, gridMin: 5, barberIds: ['aman'] };
    expect(findSlots(s, ['haircut'], at('16:02'), undefined, opts)[0]).toEqual({
      start: at('16:05'),
      barberIds: ['aman'],
    });
    expect(starts(findSlots(s, ['haircut'], at('16:00'), withParams({ leadMin: 30 })), 1)).toEqual(['16:30']);
  });
});

describe('any-barber assignment (§3.3)', () => {
  it('offers the union of barbers and dedups by time', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })],
    });
    const slot = findSlots(s, ['haircut'], at('16:00')).find((x) => x.start === at('16:20'))!;
    expect(slot.barberIds).toEqual(['vikash']);
  });

  it('tie-break 1: longest idle time', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [
        { ...booking({ barberId: 'raju', start: '15:00', min: 25 }), status: 'completed' as const },
        inChairSince({ barberId: 'vikash', start: '15:30', end: '16:00' }),
      ],
    });
    // Raju's completed booking doesn't count as busy → Raju has been idle longer than Vikash (busy until 16:00).
    expect(assignBarber(s, { start: at('16:20'), barberIds: ['vikash', 'raju'] }, at('16:00'))).toBe('raju');
  });

  it('tie-break 2: lowest load today when idle time ties', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [{ ...booking({ barberId: 'raju', start: '10:00', min: 25 }), status: 'completed' as const }],
    });
    expect(assignBarber(s, { start: at('16:20'), barberIds: ['raju', 'vikash'] }, at('16:00'))).toBe(
      'vikash',
    );
  });
});

describe('map pin (§3.4)', () => {
  it('green ≤ 20 min, amber ≤ 60, grey otherwise or closed', () => {
    const now = at('16:00');
    expect(pinState(now + minutes(20), now)).toBe('soon');
    expect(pinState(now + minutes(60), now)).toBe('later');
    expect(pinState(now + minutes(61), now)).toBe('none');
    expect(pinState(null, now)).toBe('none');
    expect(nextFree(shopState(), ['haircut'], at('16:00'))).toBe(at('16:10'));
    expect(nextFree(shopState(), ['haircut'], at('21:00'))).toBeNull();
  });
});

describe('holdBarber (§8)', () => {
  it('picks the any-barber choice for a feasible start, null otherwise', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })],
    });
    expect(holdBarber(s, ['haircut'], at('16:20'), 'cust', at('16:00'))).toBe('vikash');
    expect(holdBarber(s, ['haircut'], at('16:25'), 'cust', at('16:00'))).toBeNull();
  });
});
