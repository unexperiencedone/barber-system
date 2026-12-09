/**
 * Time helpers. Instants are UTC epoch milliseconds; durations are minutes.
 * Shop-local conversions use the built-in Intl API (no date library, decision T2).
 */
export type Instant = number;
export interface Interval {
  start: Instant;
  end: Instant;
}

export const MINUTE = 60_000;
export const minutes = (n: number): number => n * MINUTE;
export const toMinutes = (ms: number): number => ms / MINUTE;

/** Round x up to a multiple of step (tolerates float noise like 22.000000000000004). */
export const ceilStep = (x: number, step: number): number => Math.ceil(x / step - 1e-9) * step;

export const overlaps = (a: Interval, b: Interval): boolean => a.start < b.end && b.start < a.end;

/** UTC offset of a timezone at an instant, in minutes (Asia/Kolkata → 330). */
export function tzOffsetMin(at: Instant, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')!.value; // "GMT+05:30" or "GMT"
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** Ceil an instant to the start-time grid, aligned to shop-local time (D4). */
export function ceilToGrid(t: Instant, gridMin: number, timeZone: string): Instant {
  const offset = minutes(tzOffsetMin(t, timeZone));
  return ceilStep(t + offset, minutes(gridMin)) - offset;
}

/** Instant for a shop-local wall-clock time, e.g. atLocal('2026-12-01', '16:20', 'Asia/Kolkata'). */
export function atLocal(date: string, hhmm: string, timeZone: string): Instant {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  const [h, mi] = hhmm.split(':').map(Number) as [number, number];
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  const guess = naive - minutes(tzOffsetMin(naive, timeZone));
  return naive - minutes(tzOffsetMin(guess, timeZone));
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Shop-local calendar date (YYYY-MM-DD), weekday and HH:MM for an instant. */
export function localParts(t: Instant, timeZone: string): { date: string; weekday: Weekday; hhmm: string } {
  const local = new Date(t + minutes(tzOffsetMin(t, timeZone)));
  const iso = local.toISOString();
  return { date: iso.slice(0, 10), weekday: WEEKDAYS[local.getUTCDay()]!, hhmm: iso.slice(11, 16) };
}

/** Opening hours as stored in shops.open_hours: { mon: [["09:00","21:00"]], ... }. */
export type OpenHours = Partial<Record<Weekday, [string, string][]>>;

/** Open now (until when), or closed (when it next opens, and how many shop-local days from today). */
export type OpenState =
  | { open: true; closesAt: Instant }
  | { open: false; opensAt: Instant; inDays: number }
  | { open: false; opensAt: null; inDays: null };

/**
 * Whether a shop is open at `t` by its opening hours, else its next opening within a week (Home lists closed salons
 * with "Opens 8:00 AM tomorrow" instead of showing nothing, decision M0-M). A day's "24:00" is the next midnight.
 */
export function openState(hours: OpenHours, t: Instant, timeZone: string): OpenState {
  for (let day = 0; day <= 7; day++) {
    const iv = openIntervals(hours, t + minutes(day * 24 * 60), timeZone).sort((a, b) => a.start - b.start);
    for (const { start, end } of iv) {
      if (start <= t && t < end) return { open: true, closesAt: end };
      if (start > t) return { open: false, opensAt: start, inDays: day };
    }
  }
  return { open: false, opensAt: null, inDays: null };
}

/** The shop's open intervals on the local day that contains `t`. */
export function openIntervals(hours: OpenHours, t: Instant, timeZone: string): Interval[] {
  const { date, weekday } = localParts(t, timeZone);
  return (hours[weekday] ?? []).map(([from, to]) => ({
    start: atLocal(date, from, timeZone),
    end: atLocal(date, to, timeZone),
  }));
}
