/** Drift watchdog for ghost sessions (formulae §6, decisions B1, B3). */
import { defaultParams, type Params } from './config';
import { inChair } from './booking';
import { minutes, type Instant } from './time';
import type { Booking } from './types';

/** Extend E in 5-min steps until it is in the future (catches up after missed ticks, B3). */
export function extendedEnd(expectedEnd: Instant, now: Instant, p: Params = defaultParams) {
  let end = expectedEnd;
  let added = 0;
  while (now > end) {
    end += minutes(p.watchdogExtensionMin);
    added++;
  }
  return { end, added };
}

export interface WatchdogResult {
  expectedEnd: Instant;
  extensions: number;
  added: number;
  /** Ring the counter chime now ("Is {customer} still in {barber}'s chair?"): crossed the chime threshold this tick. */
  chime: boolean;
  /** The chime is showing and nobody has answered it yet. */
  needsAnswer: boolean;
  /** Pause new instant bookings for this barber. */
  pause: boolean;
}

/** One watchdog tick for a session. Returns null when the booking isn't in the chair. */
export function watchdogTick(b: Booking, now: Instant, p: Params = defaultParams): WatchdogResult | null {
  if (!inChair(b)) return null;
  const { end, added } = extendedEnd(b.expectedEnd, now, p);
  const n = b.extensions + added;
  const unanswered = b.watchdogAckedAt === null;
  return {
    expectedEnd: end,
    extensions: n,
    added,
    chime: b.extensions < p.watchdogChimeAt && n >= p.watchdogChimeAt,
    needsAnswer: n >= p.watchdogChimeAt && unanswered,
    pause: n >= p.watchdogPauseAt && unanswered,
  };
}

/** Barber paused for instant bookings because their session hit the pause threshold unanswered. */
export const isPaused = (b: Booking, p: Params = defaultParams): boolean =>
  inChair(b) && b.extensions >= p.watchdogPauseAt && b.watchdogAckedAt === null;
