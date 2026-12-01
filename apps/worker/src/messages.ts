/**
 * Push texts (M0-H: English first). The web app keeps its copy in apps/web/lib/copy.ts; pushes are written here
 * because only the worker sends them. Times are shown in the shop's timezone.
 */
import type { Instant, PushNotice } from '@barber/core';

export interface PushMessage {
  title: string;
  body: string;
  /** Where a tap opens. */
  url: string;
  /** One notification per booking: a newer one replaces the older (no pile-up). */
  tag: string;
}

const clock = (t: Instant, timeZone: string) =>
  new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone }).format(t);

export function pushMessage(
  n: PushNotice,
  o: { bookingId: string; shopName: string; timeZone: string },
): PushMessage {
  const at = (t: Instant) => clock(t, o.timeZone);
  const base = { url: `/b/${o.bookingId}`, tag: `booking-${o.bookingId}` };
  switch (n.kind) {
    case 'delay':
      if (n.delayMin === 0)
        return {
          ...base,
          title: `${o.shopName} is back on time`,
          body: `Your chair is ready around ${at(n.effectiveStart)}.`,
        };
      return n.action === 'choose'
        ? {
            ...base,
            title: `${o.shopName} is running ${n.delayMin} min late`,
            body: `Your chair is now around ${at(n.effectiveStart)}. Wait, shift or cancel in the app.`,
          }
        : {
            ...base,
            title: `${o.shopName} is running ${n.delayMin} min late`,
            body: `Your chair is now around ${at(n.effectiveStart)}. Leave a little later.`,
          };
    case 'leave':
      return {
        ...base,
        title: `Time to leave for ${o.shopName}`,
        body: `Leave by ${at(n.leaveAt)} to be on time.`,
      };
    case 'moved':
      return {
        ...base,
        title: `We moved you to ${at(n.start)}`,
        body: `You missed your time at ${o.shopName}. Tap to cancel if it doesn't suit you.`,
      };
    case 'no_show':
      return {
        ...base,
        title: 'Your booking was released',
        body: `You were not at ${o.shopName} in time. Book again any time.`,
      };
  }
}
