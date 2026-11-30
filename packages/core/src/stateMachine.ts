/**
 * Booking status machine (architecture §3.3). `held` lives only in Redis and never reaches Postgres.
 * Forward transitions only; Undo restores the previous row directly within the undo window (commands.ts).
 */
import type { BookingStatus } from './types';

export const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  confirmed: ['arrived', 'cancelled', 'no_show'],
  arrived: ['in_service', 'cancelled'],
  in_service: ['completed'], // billing_pending is a flag on in_service, not a status
  completed: [],
  cancelled: [],
  no_show: [],
};

export const canTransition = (from: BookingStatus, to: BookingStatus): boolean =>
  TRANSITIONS[from].includes(to);
export const isTerminal = (s: BookingStatus): boolean => TRANSITIONS[s].length === 0;
