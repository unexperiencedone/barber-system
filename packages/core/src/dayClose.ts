/** Day auto-close (formulae §9.1): close when AllFree AND NoLine AND NOT Held, once past closing time. */
import { defaultParams, type Params } from './config';
import { minutes, type Instant } from './time';
import type { Booking } from './types';

export type CloseBlocker = 'before_close' | 'in_service' | 'arrived' | 'upcoming' | 'held';

export interface DayCloseCheck {
  close: boolean;
  /** Why the day stays open (shown as "Day will close when the last customer is done"). */
  blockers: CloseBlocker[];
}

export function dayCloseCheck(
  i: { bookings: Booking[]; now: Instant; closingTime: Instant; keepOpen: boolean },
  p: Params = defaultParams,
): DayCloseCheck {
  const has = (f: (b: Booking) => boolean) => i.bookings.some(f);
  const checks: [CloseBlocker, boolean][] = [
    ['before_close', i.now < i.closingTime],
    ['in_service', has((b) => b.status === 'in_service')], // includes billing pending
    ['arrived', has((b) => b.status === 'arrived')],
    [
      'upcoming',
      has((b) => b.status === 'confirmed' && b.slotStart <= i.now + minutes(p.autoCloseLookaheadMin)),
    ],
    ['held', i.keepOpen],
  ];
  const blockers = checks.filter(([, hit]) => hit).map(([name]) => name);
  return { close: blockers.length === 0, blockers };
}
