/** One barber's lane: when they are free, and the cascading predicted starts of their queue (formulae §3.1, §4). */
import { defaultParams, type Params } from './config';
import { inChair, isWaiting, lengthMs } from './booking';
import { nextAvailableStart } from './duty';
import { toMinutes, type Instant } from './time';
import type { Booking, ShopState } from './types';
import { extendedEnd } from './watchdog';

export interface Prediction {
  bookingId: string;
  barberId: string;
  /** P_k: predicted actual start. */
  start: Instant;
  /** δ_k = P_k − S_k in minutes (the shop running late; ≥ 0). */
  delayMin: number;
}

export const currentSession = (state: ShopState, barberId: string): Booking | undefined =>
  state.bookings.find((b) => b.barberId === barberId && inChair(b));

/** F_b(t) = max(t, E_b); an overrunning session counts as already extended by the watchdog. */
export function freeFrom(
  state: ShopState,
  barberId: string,
  now: Instant,
  p: Params = defaultParams,
): Instant {
  const session = currentSession(state, barberId);
  return session ? Math.max(now, extendedEnd(session.expectedEnd, now, p).end) : now;
}

/** Bookings waiting on a barber, in booked order. */
export const queueOf = (state: ShopState, barberId: string): Booking[] =>
  state.bookings
    .filter((b) => b.barberId === barberId && isWaiting(b))
    .sort((a, b) => a.slotStart - b.slotStart);

/**
 * P_1 = max(S_1, E_0); P_k = max(S_k, P_{k−1} + D_{k−1}).
 * A predicted start that would run into a break or off-time moves to after it.
 */
export function predictLane(
  state: ShopState,
  barberId: string,
  now: Instant,
  p: Params = defaultParams,
): Prediction[] {
  let prevEnd = freeFrom(state, barberId, now, p);
  return queueOf(state, barberId).map((b) => {
    const D = lengthMs(b);
    const earliest = Math.max(b.slotStart, prevEnd);
    const start = nextAvailableStart(state.duty, barberId, earliest, D) ?? earliest;
    prevEnd = start + D;
    return { bookingId: b.id, barberId, start, delayMin: toMinutes(start - b.slotStart) };
  });
}

export const predictAllLanes = (state: ShopState, now: Instant, p: Params = defaultParams): Prediction[] =>
  state.barbers.flatMap((b) => predictLane(state, b.id, now, p));

/** EffectiveStart_k = max(S_k, P_k): the time we tell the customer (alerts, arrival window). */
export const effectiveStart = (slotStart: Instant, pred: Prediction | undefined): Instant =>
  Math.max(slotStart, pred?.start ?? slotStart);
