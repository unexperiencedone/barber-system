/** Customer alerts: time to leave, debounce, delay ladder and the Shift option (formulae §5, M0-Q2, M0-A, B5). */
import { defaultParams, type Params } from './config';
import { without } from './booking';
import { effectiveStart, type Prediction } from './lane';
import { findSlots, type Slot } from './slots';
import { minutes, type Instant } from './time';
import type { Booking, ShopState } from './types';

/** T_leave = EffectiveStart − T_travel − m. */
export const timeToLeave = (effStart: Instant, travelMin: number, p: Params = defaultParams): Instant =>
  effStart - minutes(travelMin + p.leaveMarginMin);

/** none: absorbed (δ < 10) · leave_later: 10 ≤ δ < 15 · choose: δ ≥ 15 → Wait / Shift / Cancel. */
export type DelayAction = 'none' | 'leave_later' | 'choose';

export function delayAction(delayMin: number, p: Params = defaultParams): DelayAction {
  if (delayMin >= p.delayChooseMin) return 'choose';
  if (delayMin >= p.delayLeaveLaterMin) return 'leave_later';
  return 'none';
}

export type Alert =
  | { kind: 'delay'; delayMin: number; effectiveStart: Instant; action: DelayAction }
  | { kind: 'leave'; leaveAt: Instant };

/**
 * Which alerts are due for a booking right now (§5.2). Only while `confirmed` (not yet arrived).
 * (a) |δ − δ_last_notified| ≥ 10, at most 3 delay alerts · (b) t ≥ T_leave − 5, once (doesn't count toward the 3).
 * After sending a delay alert the caller stores δ as `lastNotifiedDelayMin`.
 */
export function alertsDue(
  b: Booking,
  pred: Prediction | undefined,
  now: Instant,
  p: Params = defaultParams,
): Alert[] {
  if (b.status !== 'confirmed') return [];
  const delayMin = pred?.delayMin ?? 0;
  const eff = effectiveStart(b.slotStart, pred);
  const alerts: Alert[] = [];
  if (
    Math.abs(delayMin - b.lastNotifiedDelayMin) >= p.alertDebounceMin &&
    b.delayAlertsSent < p.maxDelayAlerts
  ) {
    alerts.push({ kind: 'delay', delayMin, effectiveStart: eff, action: delayAction(delayMin, p) });
  }
  if (b.travelMin !== null && b.leaveReminderSentAt === null) {
    const leaveAt = timeToLeave(eff, b.travelMin, p);
    if (now >= leaveAt - minutes(p.leaveReminderBeforeMin)) alerts.push({ kind: 'leave', leaveAt });
  }
  return alerts;
}

/**
 * Shift (δ ≥ 15): the feasible start at the SAME shop closest to the original S_k.
 * Offered only if it is closer to S_k than waiting (|c − S_k| < δ); otherwise null → only Wait / Cancel.
 */
export function shiftOption(
  state: ShopState,
  b: Booking,
  pred: Prediction,
  now: Instant,
  p: Params = defaultParams,
): Slot | null {
  if (delayAction(pred.delayMin, p) !== 'choose') return null;
  const ids = b.items.map((i) => i.serviceId);
  const best = findSlots(without(state, b.id), ids, now, p, { customerId: b.customerId })
    .map((slot) => ({ slot, gap: Math.abs(slot.start - b.slotStart) }))
    .sort((x, y) => x.gap - y.gap)[0];
  return best && best.gap < minutes(pred.delayMin) ? best.slot : null;
}
