import { describe, expect, it } from 'vitest';
import { freeFrom, predictLane } from '../src/lane';
import { impact, predictShop } from '../src/predict';
import { minutes } from '../src/time';
import type { Booking } from '../src/types';
import { at, booking, breakFor, hhmm, inChairSince, onDuty, shopState } from './fixtures';

const view = (
  preds: { bookingId: string; barberId: string; start: number; delayMin: number }[],
  who: Record<string, string>,
) => preds.map((x) => ({ who: who[x.bookingId], barber: x.barberId, P: hhmm(x.start), delta: x.delayMin }));

/** Formulae §11: Raju, s = 1.0, now 16:00, Rahul (haircut + beard) expected end 16:10. */
function workedExample() {
  const rahul = inChairSince({
    barberId: 'raju',
    start: '15:35',
    end: '16:10',
    services: ['haircut', 'beard'],
  });
  const amit = booking({ barberId: 'raju', start: '16:20', min: 25 });
  const sanjay = booking({ barberId: 'raju', start: '16:50', min: 15, services: ['beard'] });
  // Vikash is in the chair until 16:20 ("free at 16:20"); Aman is off, so only Vikash can take Amit.
  const vikashSession = inChairSince({ barberId: 'vikash', start: '15:50', end: '16:20' });
  const who = { [amit.id]: 'Amit', [sanjay.id]: 'Sanjay' };
  const state = shopState({ barbers: ['raju', 'vikash'], bookings: [rahul, amit, sanjay, vikashSession] });
  return { state, rahul, amit, sanjay, vikashSession, who };
}

const addHairSpa = (b: Booking): Booking => ({ ...b, expectedEnd: b.expectedEnd + minutes(20) });

describe('§11 worked example', () => {
  it('before the add-on: Amit P = 16:20 δ 0, Sanjay P = 16:50 δ 0', () => {
    const { state, who } = workedExample();
    expect(view(predictLane(state, 'raju', at('16:00')), who)).toEqual([
      { who: 'Amit', barber: 'raju', P: '16:20', delta: 0 },
      { who: 'Sanjay', barber: 'raju', P: '16:50', delta: 0 },
    ]);
  });

  it('Hair spa added to Rahul at 16:02 → E0 = 16:30; Amit δ = 10 on Raju before reassign', () => {
    const { state, rahul, who } = workedExample();
    const after = { ...state, bookings: state.bookings.map((b) => (b.id === rahul.id ? addHairSpa(b) : b)) };
    expect(hhmm(freeFrom(after, 'raju', at('16:02')))).toBe('16:30');
    expect(view(predictLane(after, 'raju', at('16:02')), who)[0]).toEqual({
      who: 'Amit',
      barber: 'raju',
      P: '16:30',
      delta: 10,
    });
  });

  it('reassign before shift: Amit moves to Vikash (free 16:20) with δ = 0; Sanjay stays 16:50 δ = 0', () => {
    const { state, rahul, amit, who } = workedExample();
    const after = { ...state, bookings: state.bookings.map((b) => (b.id === rahul.id ? addHairSpa(b) : b)) };
    const { predictions, moves } = predictShop(after, at('16:02'));
    expect(moves).toEqual([
      { bookingId: amit.id, fromBarberId: 'raju', toBarberId: 'vikash', start: at('16:20') },
    ]);
    expect(view(predictions, who)).toEqual([
      { who: 'Sanjay', barber: 'raju', P: '16:50', delta: 0 },
      { who: 'Amit', barber: 'vikash', P: '16:20', delta: 0 },
    ]);
  });

  it('if Vikash had been busy: Amit keeps δ = 10 (alerts then fire, see alerts tests)', () => {
    const { state, rahul, vikashSession, who } = workedExample();
    const busyVikash = { ...vikashSession, expectedEnd: at('17:30'), plannedEnd: at('17:30') };
    const after = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === rahul.id ? addHairSpa(b) : b.id === vikashSession.id ? busyVikash : b,
      ),
    };
    const { predictions, moves } = predictShop(after, at('16:02'));
    expect(moves).toEqual([]);
    expect(view(predictions, who)[0]).toEqual({ who: 'Amit', barber: 'raju', P: '16:30', delta: 10 });
  });
});

describe('predict edge cases (§4)', () => {
  it('overrun cascade: slack between bookings absorbs part of the delay', () => {
    const s = shopState({
      barbers: ['raju'],
      bookings: [
        inChairSince({ barberId: 'raju', start: '15:30', end: '16:30' }), // overran to 16:30
        booking({ barberId: 'raju', start: '16:00', min: 25 }), // P 16:30 δ 30
        booking({ barberId: 'raju', start: '16:40', min: 25 }), // P 16:55 δ 15
        booking({ barberId: 'raju', start: '17:30', min: 25 }), // slack absorbs: δ 0
      ],
    });
    expect(predictLane(s, 'raju', at('16:00')).map((x) => x.delayMin)).toEqual([30, 15, 0]);
  });

  it('a free barber starts from now; an overrunning session counts as extended (E = t + 5)', () => {
    const s = shopState({
      barbers: ['raju'],
      bookings: [inChairSince({ barberId: 'raju', start: '15:30', end: '16:00' })],
    });
    expect(hhmm(freeFrom(s, 'raju', at('16:02')))).toBe('16:05');
    expect(hhmm(freeFrom(shopState(), 'raju', at('16:02')))).toBe('16:02');
  });

  it('a predicted start that hits a break moves after the break', () => {
    const s = shopState({
      barbers: ['raju'],
      duty: [onDuty('raju'), breakFor('raju', '16:00', '16:30')],
      bookings: [booking({ barberId: 'raju', start: '15:50', min: 25 })],
    });
    expect(hhmm(predictLane(s, 'raju', at('15:00'))[0]!.start)).toBe('16:30');
  });

  it('a booking whose barber has no shift left keeps its raw predicted start', () => {
    const s = shopState({
      barbers: ['raju'],
      duty: [onDuty('raju', '09:00', '16:00')],
      bookings: [booking({ barberId: 'raju', start: '16:20', min: 25 })],
    });
    expect(predictLane(s, 'raju', at('15:00'))[0]!.delayMin).toBe(0);
  });

  it('specific-barber bookings (walk-ins with a chosen barber) are never reassigned (B2)', () => {
    const s = shopState({
      barbers: ['raju', 'vikash'],
      bookings: [
        inChairSince({ barberId: 'raju', start: '15:30', end: '16:30' }),
        booking({ barberId: 'raju', start: '16:20', min: 25, anyBarber: false }),
      ],
    });
    expect(predictShop(s, at('16:00')).moves).toEqual([]);
  });

  it('impact lists bookings whose predicted start or barber changes', () => {
    const { state, rahul, amit } = workedExample();
    const after = { ...state, bookings: state.bookings.map((b) => (b.id === rahul.id ? addHairSpa(b) : b)) };
    expect(impact(state, after, at('16:02'))).toEqual([
      {
        bookingId: amit.id,
        fromStart: at('16:20'),
        toStart: at('16:20'),
        fromBarberId: 'raju',
        toBarberId: 'vikash',
      },
    ]);
  });
});
