import { copy } from './copy';

/** Display formatting only (no time arithmetic: that lives in @barber/core). */
const timeFmt = new Map<string, Intl.DateTimeFormat>();

/** "4:20 PM" in the shop's timezone. */
export function clock(t: number, timeZone = 'Asia/Kolkata'): string {
  if (!timeFmt.has(timeZone))
    timeFmt.set(
      timeZone,
      new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }),
    );
  return timeFmt.get(timeZone)!.format(t).toUpperCase();
}

/** Integer paise → "₹230". */
export const rupees = (paise: number): string =>
  `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const km = (d: number): string => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);

/** A stored opening-hours time ("09:00", "24:00") as "9:00 AM" / "12:00 AM". Display only. */
export function hhmm12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const h24 = h % 24;
  return `${h24 % 12 || 12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

/** One day's opening hours as text: "9:00 AM – 9:00 PM", "Open 24 hours", or null when closed that day. */
export function dayHours(
  ranges: readonly (readonly [string, string])[] | undefined,
  open24: string,
): string | null {
  if (!ranges?.length) return null;
  if (ranges.length === 1 && ranges[0]![0] === '00:00' && ranges[0]![1] === '24:00') return open24;
  return ranges.map(([a, b]) => `${hhmm12(a)} – ${hhmm12(b)}`).join(', ');
}

/** "today" / "tomorrow" / "Thursday" for a time `inDays` shop-local days away (core openState gives inDays). */
export function dayName(t: number, inDays: number, timeZone = 'Asia/Kolkata'): string {
  if (inDays === 0) return copy.home.today;
  if (inDays === 1) return copy.home.tomorrow;
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone }).format(t);
}
