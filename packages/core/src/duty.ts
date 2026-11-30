/**
 * Barber availability from duty periods. A barber is available at an instant if an `on_duty` period covers it
 * and no `break` / `off` period does (a break inside a shift is simply a break period on top of it).
 */
import type { Instant, Interval } from './time';
import { overlaps } from './time';
import type { DutyPeriod } from './types';

const FOREVER = Number.MAX_SAFE_INTEGER;
const toInterval = (d: DutyPeriod): Interval => ({ start: d.startsAt, end: d.endsAt ?? FOREVER });

/** Merged on-duty intervals and the blocking (break/off) intervals of one barber. */
function shifts(duty: DutyPeriod[], barberId: string) {
  const mine = duty.filter((d) => d.barberId === barberId);
  const on = mine
    .filter((d) => d.status === 'on_duty')
    .map(toInterval)
    .sort((a, b) => a.start - b.start)
    .reduce<Interval[]>((merged, iv) => {
      const last = merged.at(-1);
      if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
      else merged.push({ ...iv });
      return merged;
    }, []);
  const blocked = mine.filter((d) => d.status !== 'on_duty').map(toInterval);
  return { on, blocked };
}

/** True if the barber is on duty for the whole interval [start, end). */
export function isAvailable(duty: DutyPeriod[], barberId: string, iv: Interval): boolean {
  const { on, blocked } = shifts(duty, barberId);
  return on.some((s) => s.start <= iv.start && iv.end <= s.end) && !blocked.some((b) => overlaps(b, iv));
}

export const isOnDutyAt = (duty: DutyPeriod[], barberId: string, t: Instant): boolean =>
  isAvailable(duty, barberId, { start: t, end: t + 1 });

/**
 * Earliest start ≥ `from` at which the barber can work `lengthMs` without hitting a break or off-time.
 * Returns null if no such time exists (shift over).
 */
export function nextAvailableStart(
  duty: DutyPeriod[],
  barberId: string,
  from: Instant,
  lengthMs: number,
): Instant | null {
  const { on, blocked } = shifts(duty, barberId);
  let t = from;
  // Terminates: every `continue` moves t strictly forward to a period boundary.
  for (;;) {
    const iv = { start: t, end: t + lengthMs };
    const shift = on.find((s) => s.end > t);
    if (!shift) return null;
    if (shift.start > t) {
      t = shift.start;
      continue;
    }
    const hit = blocked.filter((b) => overlaps(b, iv)).sort((a, b) => b.end - a.end)[0];
    if (hit) {
      t = hit.end;
      continue;
    }
    if (iv.end > shift.end) {
      const next = on.find((s) => s.start > t);
      if (!next) return null;
      t = next.start;
      continue;
    }
    return t;
  }
}
