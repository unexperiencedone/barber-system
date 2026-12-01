import { describe, expect, it } from 'vitest';
import { alertsDue, delayAction, shiftOption, timeToLeave } from '../src/alerts';
import { inArrivalWindow, lateAction, lateReference } from '../src/arrival';
import { effectiveStart, type Prediction } from '../src/lane';
import { minutes } from '../src/time';
import { at, booking, hhmm, inChairSince, shopState } from './fixtures';

const pred = (bookingId: string, slotStart: number, delayMin: number): Prediction => ({
  bookingId,
  barberId: 'raju',
  start: slotStart + minutes(delayMin),
  delayMin,
});

describe('time to leave (§5.1)', () => {
  it('C4 example: slot 4:50, 8 min travel, 3 min margin → leave 4:39', () => {
    expect(hhmm(timeToLeave(at('16:50'), 8))).toBe('16:39');
  });
  it('uses EffectiveStart = max(S, P)', () => {
    const b = booking({ barberId: 'raju', start: '16:50', min: 35 });
    expect(hhmm(effectiveStart(b.slotStart, pred(b.id, b.slotStart, 10)))).toBe('17:00');
    expect(hhmm(effectiveStart(b.slotStart, undefined))).toBe('16:50');
  });
});

describe('delay ladder (§5.3, M0-Q2)', () => {
  it.each([
    [0, 'none'],
    [9, 'none'],
    [10, 'leave_later'], // exactly 10 IS announced
    [14, 'leave_later'],
    [15, 'choose'], // Wait / Shift / Cancel from 15
    [40, 'choose'],
  ])('δ = %i → %s', (d, action) => expect(delayAction(d)).toBe(action));
});

describe('alert debounce (§5.2)', () => {
  const now = at('16:02');
  const amit = booking({ barberId: 'raju', start: '16:20', min: 25 });

  it('§11 "if Vikash had been busy": Amit δ = 10 → rule (a) fires, slot now 4:30', () => {
    expect(alertsDue(amit, pred(amit.id, amit.slotStart, 10), now)).toEqual([
      { kind: 'delay', delayMin: 10, effectiveStart: at('16:30'), action: 'leave_later' },
    ]);
  });

  it('no alert for a change under 10 min, after 3 alerts, or once arrived', () => {
    expect(alertsDue(amit, pred(amit.id, amit.slotStart, 9), now)).toEqual([]);
    expect(alertsDue({ ...amit, lastNotifiedDelayMin: 10 }, pred(amit.id, amit.slotStart, 19), now)).toEqual(
      [],
    );
    expect(alertsDue({ ...amit, delayAlertsSent: 3 }, pred(amit.id, amit.slotStart, 30), now)).toEqual([]);
    expect(alertsDue({ ...amit, status: 'arrived' }, pred(amit.id, amit.slotStart, 30), now)).toEqual([]);
  });

  it('a delay that shrinks by 10+ is announced too (back on time)', () => {
    expect(
      alertsDue(
        { ...amit, lastNotifiedDelayMin: 12, delayAlertsSent: 1 },
        pred(amit.id, amit.slotStart, 0),
        now,
      )[0],
    ).toMatchObject({
      kind: 'delay',
      delayMin: 0,
      action: 'none',
    });
  });

  it('rule (b): leave reminder at T_leave − 5, once, outside the 3-alert cap (B5)', () => {
    const b = { ...amit, travelMin: 8, delayAlertsSent: 3 }; // leave at 16:09
    expect(alertsDue(b, undefined, at('16:03'))).toEqual([]);
    expect(alertsDue(b, undefined, at('16:04'))).toEqual([{ kind: 'leave', leaveAt: at('16:09') }]);
    expect(alertsDue({ ...b, leaveReminderSentAt: at('16:04') }, undefined, at('16:05'))).toEqual([]);
    expect(alertsDue({ ...amit, travelMin: null }, undefined, at('16:15'))).toEqual([]);
  });
});

describe('Shift option (δ ≥ 15, M0-A)', () => {
  it('offers the same-shop slot closest to the original time, if closer than waiting', () => {
    const late = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [
        inChairSince({ barberId: 'raju', start: '15:30', end: '16:40' }),
        inChairSince({ barberId: 'vikash', start: '15:40', end: '16:30' }),
        late,
      ],
    });
    // Raju frees 16:40 (δ = 20). Vikash can do 16:30: 10 min from S, closer than waiting 20.
    const slot = shiftOption(s, late, pred(late.id, late.slotStart, 20), at('16:00'));
    expect(slot && hhmm(slot.start)).toBe('16:30');
    expect(slot?.barberIds).toEqual(['vikash']);
  });

  it('is not offered below δ 15 or when no slot is closer than waiting', () => {
    const late = booking({ barberId: 'raju', start: '16:20', min: 25 });
    const s = shopState({
      barbers: ['raju'],
      bookings: [inChairSince({ barberId: 'raju', start: '15:30', end: '16:40' }), late],
    });
    expect(shiftOption(s, late, pred(late.id, late.slotStart, 10), at('16:00'))).toBeNull();
    expect(shiftOption(s, late, pred(late.id, late.slotStart, 20), at('16:00'))).toBeNull(); // best is 16:40 = waiting
  });
});

describe('arrival window (§7, M0-Q3)', () => {
  const eff = at('16:50');
  it.each([
    ['16:05', true], // −45 exactly
    ['16:04', false],
    ['17:05', true], // +15 exactly
    ['17:06', false],
  ])('arrived %s for EffectiveStart 16:50 → %s', (t, ok) => expect(inArrivalWindow(at(t), eff)).toBe(ok));

  it('follows the cascade: told to come 15 min later, arriving 22 min after S is inside', () => {
    const S = at('16:20');
    const e = effectiveStart(S, pred('x', S, 15)); // 16:35
    expect(inArrivalWindow(S + minutes(22), e)).toBe(true);
    expect(inArrivalWindow(S + minutes(22), S)).toBe(false); // the old rule would have rejected them
  });
});

describe('late customer (M0-B, M0-C)', () => {
  const b = booking({ barberId: 'raju', start: '16:20', min: 25 });
  const s = shopState({ barbers: ['raju'], bookings: [b] });
  const eff = b.slotStart;

  it('nothing before EffectiveStart + 15, or once arrived', () => {
    expect(lateAction(s, b, eff, at('16:34'))).toEqual({ kind: 'none' });
    expect(lateAction(s, { ...b, status: 'arrived' }, eff, at('16:40'))).toEqual({ kind: 'none' });
  });

  it('at +15 the booking moves to the earliest free slot (≥ now + lead) at the same shop', () => {
    const r = lateAction(s, b, eff, at('16:35'));
    expect(r.kind === 'move' && hhmm(r.slot.start)).toBe('16:50');
  });

  it('moves once: late again → no-show', () => {
    expect(lateAction(s, { ...b, lateMoves: 1 }, eff, at('16:35'))).toEqual({ kind: 'no_show' });
  });

  it('no slot left today → no-show, not tomorrow', () => {
    const evening = booking({ barberId: 'raju', start: '20:20', min: 25 });
    expect(
      lateAction(
        shopState({ barbers: ['raju'], bookings: [evening] }),
        evening,
        evening.slotStart,
        at('20:35'),
      ),
    ).toEqual({
      kind: 'no_show',
    });
  });
});

describe('lateReference (M0-B)', () => {
  const b = booking({ barberId: 'raju', start: '16:00', min: 25 });
  it('shop still busy → the predicted start; chair ready → the time we last told them', () => {
    expect(hhmm(lateReference(b, pred(b.id, b.slotStart, 20), at('16:05')))).toBe('16:20');
    expect(hhmm(lateReference(b, pred(b.id, b.slotStart, 15), at('16:15')))).toBe('16:00');
    expect(
      hhmm(lateReference({ ...b, lastNotifiedDelayMin: 20 }, pred(b.id, b.slotStart, 25), at('16:30'))),
    ).toBe('16:20');
    expect(hhmm(lateReference(b, undefined, at('16:15')))).toBe('16:00');
  });
});
