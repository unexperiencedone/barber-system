/**
 * One worker tick (architecture §4). Milestone 0 only decides WHICH shops to process and logs them;
 * Milestone 3 runs, per shop: watchdog, alerts, late moves / no-shows and auto-close (all from @barber/core).
 */
import { openIntervals, type Instant, type OpenHours } from '@barber/core';

export interface ShopRow {
  id: string;
  name: string;
  timezone: string;
  open_hours: OpenHours;
}

/** A shop needs processing while it is open, plus a grace period after closing (overruns, auto-close). */
export function shopsToProcess(shops: ShopRow[], now: Instant, graceMin = 60): ShopRow[] {
  const grace = graceMin * 60_000;
  return shops.filter((s) =>
    openIntervals(s.open_hours, now, s.timezone).some((o) => o.start <= now && now < o.end + grace),
  );
}

export const describeTick = (now: Instant, due: ShopRow[], total: number): string =>
  `[tick ${new Date(now).toISOString()}] ${due.length}/${total} shops to process` +
  (due.length ? `: ${due.map((s) => s.name).join(', ')}` : '');
