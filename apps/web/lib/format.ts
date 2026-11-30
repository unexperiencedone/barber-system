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
