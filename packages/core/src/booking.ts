/** Small, pure helpers about a single booking. */
import { toMinutes } from './time';
import type { Booking, BookingStatus, Service, ShopState } from './types';

/** Statuses that hold barber time (same set as the DB exclusion constraint). */
export const ACTIVE: readonly BookingStatus[] = ['confirmed', 'arrived', 'in_service'];
/** Waiting for a chair: booked or arrived, not started. */
export const WAITING: readonly BookingStatus[] = ['confirmed', 'arrived'];

export const isActive = (b: Booking): boolean => ACTIVE.includes(b.status);
export const isWaiting = (b: Booking): boolean => WAITING.includes(b.status);
/** In the chair right now (a billing-pending session has already left the chair). */
export const inChair = (b: Booking): boolean => b.status === 'in_service' && !b.billingPending;

/** Planned length D_k in ms of a booking that hasn't started (add-ons included, M0-Q1). */
export const lengthMs = (b: Booking): number => b.expectedEnd - b.slotStart;
export const lengthMin = (b: Booking): number => toMinutes(lengthMs(b));

export const servicesById = (state: ShopState, ids: string[]): Service[] =>
  ids.map((id) => {
    const s = state.services.find((x) => x.id === id);
    if (!s) throw new Error(`Unknown service ${id}`);
    return s;
  });

export const bookingServices = (state: ShopState, b: Booking): Service[] =>
  servicesById(
    state,
    b.items.map((i) => i.serviceId),
  );

/** Station types the services need (B7: held for the whole booking). */
export const stationsFor = (services: Service[]): string[] => [
  ...new Set(services.flatMap((s) => (s.stationType ? [s.stationType] : []))),
];

export const canDo = (skills: string[], serviceIds: string[]): boolean =>
  serviceIds.every((id) => skills.includes(id));

/** The same state without one booking (to look for a different slot for it). */
export const without = (state: ShopState, bookingId: string): ShopState => ({
  ...state,
  bookings: state.bookings.filter((x) => x.id !== bookingId),
});
