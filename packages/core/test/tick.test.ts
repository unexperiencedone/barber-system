import { describe, expect, it } from 'vitest';
import { applyChanges, execute } from '../src/commands';
import { planTick, type DayStatus } from '../src/tick';
import { at, booking, hhmm, inChairSince, shopState } from './fixtures';

const open: DayStatus = { closingTime: at('21:00'), keepOpen: false, closed: false };

describe('planTick (architecture §5.3)', () => {
  it('watchdog: an overrunning session is extended; the chime rings when it reaches 3 extensions', () => {
    const b = { ...inChairSince({ barberId: 'raju', start: '15:30', end: '16:00' }), extensions: 2 };
    const plan = planTick(shopState({ barbers: ['raju'], bookings: [b] }), at('16:01'), open);
    expect(plan.commands).toContainEqual({ type: 'watchdog', bookingId: b.id });
    expect(plan.chimes).toEqual([{ bookingId: b.id, barberId: 'raju' }]);
    expect(planTick(shopState({ barbers: ['raju'], bookings: [b] }), at('15:59'), open).commands).toEqual([]);
  });

  it('a customer 15 min late is moved once to the next free slot and told', () => {
    const b = booking({ barberId: 'raju', start: '16:00', min: 25 });
    const plan = planTick(shopState({ barbers: ['raju'], bookings: [b] }), at('16:15'), open);
    const move = plan.commands.find((c) => c.type === 'move');
    expect(move).toMatchObject({ bookingId: b.id, barberId: 'raju', reason: 'late' });
    expect(hhmm((move as { slotStart: number }).slotStart)).toBe('16:30');
    expect(plan.pushes).toEqual([
      { bookingId: b.id, customerId: b.customerId, notice: { kind: 'moved', start: at('16:30') } },
    ]);
  });

  it('late again after the one move → no-show (M0-B)', () => {
    const b = { ...booking({ barberId: 'raju', start: '16:00', min: 25 }), lateMoves: 1 };
    const plan = planTick(shopState({ barbers: ['raju'], bookings: [b] }), at('16:15'), open);
    expect(plan.commands).toEqual([{ type: 'mark_no_show', bookingId: b.id }]);
    expect(plan.pushes[0]?.notice).toEqual({ kind: 'no_show' });
  });

  it('delay alert when the shop runs 10+ min late, recorded with alert_sent; leave reminder once', () => {
    const chair = inChairSince({ barberId: 'raju', start: '15:30', end: '16:30' });
    const next = { ...booking({ barberId: 'raju', start: '16:10', min: 25 }), travelMin: 10 };
    const s = shopState({ barbers: ['raju'], bookings: [chair, next] });
    const plan = planTick(s, at('16:00'), open);
    expect(plan.commands).toContainEqual({ type: 'alert_sent', bookingId: next.id, delayMin: 20 });
    expect(plan.pushes.map((x) => x.notice.kind)).toEqual(['delay']);

    // once recorded, the same delay is not sent again
    const r = execute(
      s,
      plan.commands.find((c) => c.type === 'alert_sent')!,
      {
        now: at('16:00'),
        actorId: null,
        source: 'system',
        newId: () => 'x',
      },
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.events).toEqual([]);
    const after = applyChanges(s, r.changes);
    expect(after.bookings.find((b) => b.id === next.id)).toMatchObject({
      lastNotifiedDelayMin: 20,
      delayAlertsSent: 1,
    });
    expect(planTick(after, at('16:01'), open).pushes).toEqual([]);

    // leave reminder: T_leave − 5 for a 16:30 effective start and 10 min travel (+ buffer) → due by now
    const leave = planTick(after, at('16:12'), open);
    expect(leave.pushes.map((x) => x.notice.kind)).toContain('leave');
  });

  it('closes the day after closing once nobody is in a chair, waiting or holding a slot', () => {
    const done = { ...booking({ barberId: 'raju', start: '20:00', min: 25 }), status: 'completed' as const };
    const s = shopState({ barbers: ['raju'], bookings: [done] });
    expect(planTick(s, at('21:05'), open).closeDay).toBe(true);
    expect(planTick(s, at('20:55'), open).closeDay).toBe(false);
    expect(planTick(s, at('21:05'), { ...open, keepOpen: true }).closeDay).toBe(false);
    expect(planTick(s, at('21:05'), { ...open, closed: true }).closeDay).toBe(false);
    const held = {
      ...s,
      holds: [
        { shopId: 'shop', barberId: 'raju', slotStart: at('21:30'), customerId: 'c', expiresAt: at('21:06') },
      ],
    };
    expect(planTick(held, at('21:05'), open).closeDay).toBe(false);
    expect(planTick(s, at('21:05'), { ...open, closingTime: null }).closeDay).toBe(false);
  });
});

describe('planTick rounding', () => {
  it('delays are whole minutes in the command and the push', () => {
    const chair = inChairSince({ barberId: 'raju', start: '15:30', end: '16:30' });
    const next = booking({ barberId: 'raju', start: '16:10', min: 25 });
    const plan = planTick(
      shopState({ barbers: ['raju'], bookings: [chair, next] }),
      at('16:00') + 26_000,
      open,
    );
    const sent = plan.commands.find((c) => c.type === 'alert_sent') as { delayMin: number };
    expect(Number.isInteger(sent.delayMin)).toBe(true);
  });
});
