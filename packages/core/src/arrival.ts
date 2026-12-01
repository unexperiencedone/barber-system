/** Arrival window, late move and no-show (formulae §7, decisions M0-Q3, M0-B, M0-C). */
import { defaultParams, type Params } from './config';
import { without } from './booking';
import type { Prediction } from './lane';
import { findSlots, type Slot } from './slots';
import { minutes, type Instant } from './time';
import type { Booking, ShopState } from './types';

/** EffectiveStart − 45 ≤ arrived_at ≤ EffectiveStart + 15 (the window follows the cascade). */
export const inArrivalWindow = (arrivedAt: Instant, effStart: Instant, p: Params = defaultParams): boolean =>
  arrivedAt >= effStart - minutes(p.earlyWindowMin) && arrivedAt <= effStart + minutes(p.lateWindowMin);

/**
 * The start a customer is held to for lateness (M0-B). The cascade can't place an absent customer's start before
 * `now`, so their predicted start slides with the clock; it is only meaningful while the shop is still busy.
 * Shop still busy (P in the future) → P. Chair ready → the time we last told them: S + the last notified delay.
 */
export const lateReference = (b: Booking, pred: Prediction | undefined, now: Instant): Instant =>
  pred && pred.start > now ? pred.start : b.slotStart + minutes(b.lastNotifiedDelayMin);

export type LateAction = { kind: 'none' } | { kind: 'move'; slot: Slot } | { kind: 'no_show' };

/**
 * A confirmed booking 15+ min past its EffectiveStart is moved once to the earliest free slot at the same shop
 * (any barber, ≥ now + lead). If moves are used up, or nothing is left today, it becomes a no-show.
 */
export function lateAction(
  state: ShopState,
  b: Booking,
  effStart: Instant,
  now: Instant,
  p: Params = defaultParams,
): LateAction {
  if (b.status !== 'confirmed' || now < effStart + minutes(p.lateMoveAfterMin)) return { kind: 'none' };
  if (b.lateMoves >= p.maxLateMoves) return { kind: 'no_show' };
  const ids = b.items.map((i) => i.serviceId);
  const slot = findSlots(without(state, b.id), ids, now, p, { customerId: b.customerId })[0];
  return slot ? { kind: 'move', slot } : { kind: 'no_show' };
}
