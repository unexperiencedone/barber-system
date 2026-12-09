import { describe, expect, it } from 'vitest';
import { barberDayView, counterView, trackerView } from '../src/views';
import { at, booking, breakFor, hhmm, inChairSince, onDuty, shopState } from './fixtures';

describe('trackerView (A2)', () => {
  it('on time: leave at slot − travel − margin, minutes until leave', () => {
    const b = {
      ...booking({ barberId: 'raju', start: '16:50', min: 35, services: ['haircut', 'beard'] }),
      travelMin: 8,
    };
    const v = trackerView(shopState({ bookings: [b] }), b.id, at('16:28'))!;
    expect([hhmm(v.effectiveStart), v.delayMin, v.action, hhmm(v.leaveAt!), v.minutesUntilLeave]).toEqual([
      '16:50',
      0,
      'none',
      '16:39',
      11,
    ]);
    expect(v.services).toEqual(['haircut', 'beard']);
    expect(v.barberName).toBe('raju');
    expect([hhmm(v.arriveAt!), hhmm(v.doneAt)]).toEqual(['16:47', '17:25']); // journey bar
  });

  it('running late: delay, ladder action and a later leave time; null travel → no leave time', () => {
    const b = { ...booking({ barberId: 'raju', start: '16:20', min: 25 }), anyBarber: false };
    const s = shopState({
      barbers: ['raju'],
      bookings: [inChairSince({ barberId: 'raju', start: '15:40', end: '16:30' }), b],
    });
    const v = trackerView(s, b.id, at('16:00'))!;
    expect([hhmm(v.effectiveStart), v.delayMin, v.action, v.leaveAt, v.minutesUntilLeave]).toEqual([
      '16:30',
      10,
      'leave_later',
      null,
      null,
    ]);
    expect([v.arriveAt, hhmm(v.doneAt)]).toEqual([null, '16:55']); // done moves with the delay: 16:30 + 25 min
    expect(trackerView(s, 'nope', at('16:00'))).toBeNull();
  });

  it('delay is shown in whole minutes', () => {
    const b = { ...booking({ barberId: 'raju', start: '16:20', min: 25 }), anyBarber: false };
    const s = shopState({ barbers: ['raju'], bookings: [b] });
    // chair free, slot passed: the earliest start is now, 16:30:20 → 10 min 20 s late → 10
    expect(trackerView(s, b.id, at('16:30') + 20_000)!.delayMin).toBe(10);
  });

  it('queue: who is in the chair and how many wait before you, without naming them', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [
        inChairSince({ barberId: 'raju', start: '15:40', end: '16:30' }),
        booking({ id: 'a', barberId: 'vikash', start: '16:10', min: 20 }),
        { ...booking({ id: 'b', barberId: 'raju', start: '16:30', min: 20 }), status: 'arrived' as const },
        booking({ id: 'me', barberId: 'vikash', start: '16:40', min: 20 }),
        booking({ id: 'later', barberId: 'raju', start: '17:30', min: 20 }),
        {
          ...booking({ id: 'gone', barberId: 'raju', start: '16:00', min: 20 }),
          status: 'cancelled' as const,
        },
      ],
    });
    expect(trackerView(s, 'me', at('16:00'))!.queue).toEqual({ inChair: 1, ahead: 2 });
  });

  it('a booking already in the chair has no prediction and no shift', () => {
    const b = inChairSince({ barberId: 'raju', start: '15:40', end: '16:30' });
    const v = trackerView(shopState({ bookings: [b] }), b.id, at('16:00'))!;
    expect(v).toMatchObject({ delayMin: 0, shift: null });
    expect(hhmm(v.doneAt)).toBe('16:30'); // seated: the live end
  });
});

describe('counterView (X lane tiles)', () => {
  it('lanes: in chair with minutes left, free with next, break with back-in, off', () => {
    const rahul = {
      ...inChairSince({ barberId: 'raju', start: '15:40', end: '16:08' }),
      customerName: 'Rahul',
    };
    const amit = {
      ...booking({ barberId: 'vikash', start: '16:20', min: 25 }),
      customerName: 'Amit',
      status: 'arrived' as const,
    };
    const s = shopState({
      barbers: ['raju', 'vikash', 'aman', 'sohan'],
      duty: [
        onDuty('raju'),
        onDuty('vikash'),
        onDuty('aman'),
        breakFor('aman', '15:50', '16:12'),
        onDuty('sohan', '09:00', '12:00'),
      ],
      bookings: [rahul, amit],
    });
    const v = counterView(s, at('16:00'));
    expect(v.lanes.map((l) => [l.name, l.status])).toEqual([
      ['raju', 'in_chair'],
      ['vikash', 'free'],
      ['aman', 'break'],
      ['sohan', 'off'],
    ]);
    expect(v.lanes[0]!.session).toMatchObject({ customerName: 'Rahul', minutesLeft: 8, needsAnswer: false });
    const { startedAt, endsAt, progress } = v.lanes[0]!.session!;
    expect([startedAt, endsAt, progress]).toEqual([at('15:40'), at('16:08'), 20 / 28]); // 20 of 28 min done
    expect(v.lanes[1]!.next).toMatchObject({ customerName: 'Amit', start: at('16:20'), arrived: true });
    expect(v.lanes[2]!.backInMin).toBe(12);
    expect(v.upcoming.map((u) => [u.customerName, u.barberName])).toEqual([['Amit', 'vikash']]);
  });

  it('lanes follow chair order; barbers without a fixed chair come last, by name', () => {
    const base = shopState({ barbers: ['raju', 'vikash', 'aman', 'sohan', 'imran'] });
    const chairs: Record<string, number | null> = { raju: 3, vikash: 1, aman: null, sohan: 2, imran: null };
    const s = { ...base, barbers: base.barbers.map((b) => ({ ...b, chairNo: chairs[b.id]! })) };
    expect(counterView(s, at('16:00')).lanes.map((l) => [l.name, l.chairNo])).toEqual([
      ['vikash', 1],
      ['sohan', 2],
      ['raju', 3],
      ['aman', null],
      ['imran', null],
    ]);
  });

  it('check-in requests, billing pending and the watchdog chime', () => {
    const asked = {
      ...booking({ barberId: 'raju', start: '16:50', min: 25 }),
      customerName: 'Amit',
      checkinRequestedAt: at('16:30'),
    };
    const billing = {
      ...inChairSince({ barberId: 'vikash', start: '15:40', end: '16:00' }),
      billingPending: true,
      customerName: 'Neha',
    };
    const ghost = { ...inChairSince({ barberId: 'raju', start: '15:00', end: '16:15' }), extensions: 3 };
    const v = counterView(shopState({ bookings: [asked, billing, ghost] }), at('16:31'));
    expect(v.checkins.map((c) => c.customerName)).toEqual(['Amit']);
    expect(v.lanes[1]!.billingPending).toEqual([
      { bookingId: billing.id, customerName: 'Neha', totalPaise: 15000 },
    ]);
    expect(v.lanes[1]!.status).toBe('free');
    expect(v.lanes[0]!.session).toMatchObject({ needsAnswer: true, minutesLeft: 4 }); // overrun → extended to 16:35
  });
});

describe('barberDayView (barber dashboard, M0-F)', () => {
  it("shows the barber's own lane, queue and finished work, with no money anywhere", () => {
    const done = {
      ...inChairSince({ barberId: 'raju', start: '15:00', end: '15:25' }),
      status: 'completed' as const,
      endedAt: at('15:25'),
      customerName: 'Neha',
    };
    const now_ = {
      ...inChairSince({ barberId: 'raju', start: '15:40', end: '16:08' }),
      customerName: 'Rahul',
    };
    const next = { ...booking({ barberId: 'raju', start: '16:20', min: 25 }), customerName: 'Amit' };
    const other = { ...booking({ barberId: 'vikash', start: '16:20', min: 25 }), customerName: 'Sanjay' };
    const v = barberDayView(shopState({ bookings: [done, now_, next, other] }), 'raju', at('16:00'))!;
    expect(v.lane).toMatchObject({
      name: 'raju',
      status: 'in_chair',
      session: { customerName: 'Rahul', minutesLeft: 8 },
    });
    expect(v.queue.map((q) => q.customerName)).toEqual(['Amit']);
    expect(v.done).toEqual([
      {
        bookingId: done.id,
        customerName: 'Neha',
        services: ['haircut'],
        startedAt: at('15:00'),
        endedAt: at('15:25'),
      },
    ]);
    expect(JSON.stringify(v)).not.toMatch(/paise/i);
    expect(barberDayView(shopState(), 'nobody', at('16:00'))).toBeNull();
  });

  it('billing-pending sessions show the customer but not the amount', () => {
    const billing = {
      ...inChairSince({ barberId: 'raju', start: '15:40', end: '16:00' }),
      billingPending: true,
    };
    const v = barberDayView(shopState({ bookings: [billing] }), 'raju', at('16:10'))!;
    expect(v.lane.billingPending).toEqual([{ bookingId: billing.id, customerName: billing.customerName }]);
    expect(v.lane.session).toBeNull();
  });
});
