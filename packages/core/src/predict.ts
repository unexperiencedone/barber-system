/** Shop-wide prediction with "reassign before shift" (formulae §4, §4.1, decision B2). */
import { defaultParams, type Params } from './config';
import { bookingServices, canDo, lengthMs, stationsFor } from './booking';
import { nextAvailableStart } from './duty';
import { freeFrom, predictAllLanes, type Prediction } from './lane';
import { canPlace, occupancy } from './occupancy';
import { minutes, type Instant } from './time';
import type { ShopState } from './types';

export interface Move {
  bookingId: string;
  fromBarberId: string;
  toBarberId: string;
  /** Predicted start with the new barber. */
  start: Instant;
}

export interface ShopPrediction {
  predictions: Prediction[];
  /** Reassignments to apply (each one is a `move` command). Moving only changes WHO serves; start stays manual. */
  moves: Move[];
  /** The state with the moves applied. */
  state: ShopState;
}

const withBarber = (state: ShopState, bookingId: string, barberId: string): ShopState => ({
  ...state,
  bookings: state.bookings.map((b) => (b.id === bookingId ? { ...b, barberId } : b)),
});

/** The earliest delayed any-barber booking another qualified barber can take within tolerance. */
function findReassign(
  state: ShopState,
  preds: Prediction[],
  now: Instant,
  p: Params,
  done: Set<string>,
): Move | null {
  const busy = occupancy(state, preds, now, p);
  const delayed = preds
    .filter((x) => x.delayMin > 0 && !done.has(x.bookingId))
    .map((x) => ({ pred: x, booking: state.bookings.find((b) => b.id === x.bookingId)! }))
    .filter(({ booking }) => booking.anyBarber)
    .sort((a, b) => a.booking.slotStart - b.booking.slotStart);

  for (const { pred, booking } of delayed) {
    const services = bookingServices(state, booking);
    const D = lengthMs(booking);
    const options = state.barbers
      .filter(
        (b) =>
          b.id !== pred.barberId &&
          canDo(
            b.skills,
            services.map((s) => s.id),
          ),
      )
      .flatMap((b) => {
        const from = Math.max(booking.slotStart, freeFrom(state, b.id, now, p));
        const start = nextAvailableStart(state.duty, b.id, from, D);
        if (
          start === null ||
          start > booking.slotStart + minutes(p.reassignToleranceMin) ||
          start >= pred.start
        )
          return [];
        const window = { start, end: start + D };
        return canPlace(state, busy, {
          barberId: b.id,
          window,
          stations: stationsFor(services),
          exclude: booking.id,
        })
          ? [{ bookingId: booking.id, fromBarberId: pred.barberId, toBarberId: b.id, start }]
          : [];
      })
      .sort((a, b) => a.start - b.start);
    if (options[0]) return options[0];
  }
  return null;
}

/** Predict every lane, reassigning delayed any-barber bookings first. Each booking moves at most once per call. */
export function predictShop(state: ShopState, now: Instant, p: Params = defaultParams): ShopPrediction {
  const moves: Move[] = [];
  const moved = new Set<string>();
  let current = state;
  for (;;) {
    const predictions = predictAllLanes(current, now, p);
    const move = findReassign(current, predictions, now, p, moved);
    if (!move) return { predictions, moves, state: current };
    moves.push(move);
    moved.add(move.bookingId);
    current = withBarber(current, move.bookingId, move.toBarberId);
  }
}

/** How a change (e.g. an add-on) shifts other bookings: shown on the counter before saving (S4). */
export function impact(before: ShopState, after: ShopState, now: Instant, p: Params = defaultParams) {
  const old = new Map(predictShop(before, now, p).predictions.map((x) => [x.bookingId, x]));
  return predictShop(after, now, p)
    .predictions.map((x) => ({ next: x, prev: old.get(x.bookingId) }))
    .filter(({ next, prev }) => prev && (prev.start !== next.start || prev.barberId !== next.barberId))
    .map(({ next, prev }) => ({
      bookingId: next.bookingId,
      fromStart: prev!.start,
      toStart: next.start,
      fromBarberId: prev!.barberId,
      toBarberId: next.barberId,
    }));
}
