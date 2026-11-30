/**
 * Who is busy when. Every active booking has two intervals:
 *  - `sold`:   [S_k, planned_end) — the time the customer bought (what the DB constraint guards, M0-Q1)
 *  - `actual`: [P_k, P_k + D_k)   — when the chair will really be used (predictions, add-ons, overruns)
 * A barber can't take new work overlapping either. Chairs and stations are limited by `actual`.
 */
import { defaultParams, type Params } from './config';
import { bookingServices, inChair, isWaiting, lengthMs, stationsFor } from './booking';
import { hasRoom } from './capacity';
import { isAvailable } from './duty';
import { freeFrom, type Prediction } from './lane';
import { overlaps, type Instant, type Interval } from './time';
import type { ShopState } from './types';

export interface Busy {
  bookingId: string;
  barberId: string;
  sold: Interval;
  actual: Interval;
  stations: string[];
}

export function occupancy(
  state: ShopState,
  predictions: Prediction[],
  now: Instant,
  p: Params = defaultParams,
): Busy[] {
  return state.bookings.flatMap((b): Busy[] => {
    if (!b.barberId) return [];
    const sold = { start: b.slotStart, end: b.plannedEnd };
    const stations = stationsFor(bookingServices(state, b));
    if (inChair(b)) {
      const actual = { start: b.startedAt ?? b.slotStart, end: freeFrom(state, b.barberId, now, p) };
      return [{ bookingId: b.id, barberId: b.barberId, sold, actual, stations }];
    }
    const pred = predictions.find((x) => x.bookingId === b.id);
    if (!isWaiting(b) || !pred) return [];
    return [
      {
        bookingId: b.id,
        barberId: b.barberId,
        sold,
        actual: { start: pred.start, end: pred.start + lengthMs(b) },
        stations,
      },
    ];
  });
}

export interface Placement {
  barberId: string;
  window: Interval;
  stations: string[];
  /** Ignore this booking's own time (when moving it). */
  exclude?: string;
}

/** Feasibility conditions 2 and 3 of formulae §3.2: duty, no overlap, chairs and stations. */
export function canPlace(
  state: ShopState,
  busy: Busy[],
  { barberId, window, stations, exclude }: Placement,
): boolean {
  const others = busy.filter((x) => x.bookingId !== exclude);
  const actual = (list: Busy[]) => list.map((x) => x.actual);
  return (
    isAvailable(state.duty, barberId, window) &&
    !others.some(
      (x) => x.barberId === barberId && (overlaps(x.sold, window) || overlaps(x.actual, window)),
    ) &&
    hasRoom(actual(others), window, state.shop.chairs) &&
    stations.every((st) =>
      hasRoom(actual(others.filter((x) => x.stations.includes(st))), window, state.shop.stations[st] ?? 0),
    )
  );
}
