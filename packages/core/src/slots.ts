/** Slot generation, "any barber" assignment and map pins (formulae §3.2–§3.4). */
import { defaultParams, type Params } from './config';
import { canDo, servicesById, stationsFor } from './booking';
import { serviceDuration } from './duration';
import { currentSession, freeFrom } from './lane';
import { canPlace, occupancy, type Busy } from './occupancy';
import { predictShop } from './predict';
import { ceilToGrid, minutes, toMinutes, type Instant } from './time';
import type { ShopState } from './types';
import { isPaused } from './watchdog';

export interface Slot {
  start: Instant;
  /** Barbers who can take this start. */
  barberIds: string[];
}

export interface SlotOptions {
  /** Earliest start wanted (e.g. when the customer can arrive). */
  from?: Instant;
  /** The asking customer: their own hold doesn't block them. */
  customerId?: string | null;
  /** Override lead and grid (walk-ins use lead 0 and the 5-min duration step). */
  leadMin?: number;
  gridMin?: number;
  barberIds?: string[];
}

const heldByOther = (
  state: ShopState,
  barberId: string,
  start: Instant,
  customerId: string | null,
  now: Instant,
) =>
  state.holds.some(
    (h) =>
      h.barberId === barberId && h.slotStart === start && h.customerId !== customerId && h.expiresAt > now,
  );

/** All feasible starts for the services, merged across qualified barbers (§3.2, §3.3). */
export function findSlots(
  state: ShopState,
  serviceIds: string[],
  now: Instant,
  p: Params = defaultParams,
  opts: SlotOptions = {},
): Slot[] {
  const services = servicesById(state, serviceIds);
  const stations = stationsFor(services);
  const { predictions, state: s } = predictShop(state, now, p);
  const busy = occupancy(s, predictions, now, p);
  const grid = opts.gridMin ?? p.gridMin;
  const earliest = Math.max(now + minutes(opts.leadMin ?? p.leadMin), opts.from ?? now);
  const byStart = new Map<Instant, string[]>();

  for (const barber of s.barbers) {
    if (!canDo(barber.skills, serviceIds) || (opts.barberIds && !opts.barberIds.includes(barber.id)))
      continue;
    const D = minutes(serviceDuration(services, barber.speedFactor, p));
    const from = Math.max(earliest, freeFrom(s, barber.id, now, p)); // condition 4: c ≥ F_b(t)
    const session = currentSession(s, barber.id);
    const pausedUntil = session && isPaused(session, p) ? now + minutes(p.pauseWindowMin) : -Infinity;

    for (const open of s.shop.open) {
      for (
        let c = ceilToGrid(Math.max(open.start, from), grid, s.shop.timezone);
        c + D <= open.end;
        c += minutes(grid)
      ) {
        const ok =
          c >= pausedUntil &&
          !heldByOther(s, barber.id, c, opts.customerId ?? null, now) &&
          canPlace(s, busy, { barberId: barber.id, window: { start: c, end: c + D }, stations });
        if (ok) byStart.set(c, [...(byStart.get(c) ?? []), barber.id]);
      }
    }
  }
  return [...byStart.entries()].sort(([a], [b]) => a - b).map(([start, barberIds]) => ({ start, barberIds }));
}

/** Earliest feasible start ≥ `from` (any barber), or null. Powers Free near you and the hero card. */
export const earliestSlot = (
  state: ShopState,
  serviceIds: string[],
  now: Instant,
  from: Instant,
  p: Params = defaultParams,
): Slot | null => findSlots(state, serviceIds, now, p, { from })[0] ?? null;

/**
 * b* among the barbers free at the chosen start. Tie-break: longest idle time, then lowest load today (§3.3).
 * Every barber in `slot.barberIds` has earliest feasible start = slot.start, so the argmin is a tie-break.
 */
export function assignBarber(state: ShopState, slot: Slot, now: Instant, p: Params = defaultParams): string {
  const { predictions, state: s } = predictShop(state, now, p);
  const busy = occupancy(s, predictions, now, p);
  const idleMin = (id: string) => {
    const ends = busy
      .filter((x: Busy) => x.barberId === id && x.actual.end <= slot.start)
      .map((x) => x.actual.end);
    return ends.length ? toMinutes(slot.start - Math.max(...ends)) : Infinity;
  };
  const loadMin = (id: string) =>
    s.bookings
      .filter((b) => b.barberId === id && b.status !== 'cancelled' && b.status !== 'no_show')
      .reduce((sum, b) => sum + toMinutes(b.expectedEnd - b.slotStart), 0);
  return [...slot.barberIds].sort((a, b) => idleMin(b) - idleMin(a) || loadMin(a) - loadMin(b))[0]!;
}

/**
 * The barber a 2-minute hold reserves for (§8): the "any barber" pick for this start, or null if the start
 * is no longer feasible for this customer. Confirm re-checks with the hold in place.
 */
export function holdBarber(
  state: ShopState,
  serviceIds: string[],
  start: Instant,
  customerId: string,
  now: Instant,
  p: Params = defaultParams,
): string | null {
  const slot = findSlots(state, serviceIds, now, p, { customerId }).find((s) => s.start === start);
  return slot ? assignBarber(state, slot, now, p) : null;
}

/** NextFree(shop) for the map pin (§3.4). */
export const nextFree = (state: ShopState, serviceIds: string[], now: Instant, p: Params = defaultParams) =>
  earliestSlot(state, serviceIds, now, now, p)?.start ?? null;

/** soon = green, later = amber, none = grey (no slot today / closed). Named by meaning; colours come from tokens. */
export type PinState = 'soon' | 'later' | 'none';

/** Pin: green ≤ 20 min, amber ≤ 60 min, grey otherwise or closed (§3.4). */
export function pinState(next: Instant | null, now: Instant, p: Params = defaultParams): PinState {
  if (next === null) return 'none';
  const wait = toMinutes(next - now);
  return wait <= p.pinGreenMin ? 'soon' : wait <= p.pinAmberMin ? 'later' : 'none';
}
