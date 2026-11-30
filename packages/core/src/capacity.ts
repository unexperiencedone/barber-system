/** Shop capacity: lanes, chairs and shared stations (formulae §1). */
import { isOnDutyAt } from './duty';
import type { Instant, Interval } from './time';
import type { ShopState } from './types';

/** Lanes(t) = min(B_on(t), C(t)). */
export function lanes(state: ShopState, t: Instant): number {
  const onDuty = state.barbers.filter((b) => isOnDutyAt(state.duty, b.id, t)).length;
  return Math.min(onDuty, state.shop.chairs);
}

/** Highest number of intervals running at the same moment inside `window`. */
export function maxConcurrent(intervals: Interval[], window: Interval): number {
  const inside = intervals.filter((iv) => iv.start < window.end && window.start < iv.end);
  const points = [window.start, ...inside.map((iv) => iv.start).filter((s) => s > window.start)];
  return Math.max(0, ...points.map((pt) => inside.filter((iv) => iv.start <= pt && pt < iv.end).length));
}

/** Is there room for one more session over `window`, given `count` units of the resource? */
export const hasRoom = (busy: Interval[], window: Interval, count: number): boolean =>
  maxConcurrent(busy, window) < count;
