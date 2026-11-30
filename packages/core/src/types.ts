/** Domain types: the in-memory shape of one shop's day. Mirrors packages/db tables (camelCase). */
import type { Instant, Interval } from './time';

export type BookingStatus = 'confirmed' | 'arrived' | 'in_service' | 'completed' | 'cancelled' | 'no_show';
export type BookingSource = 'app' | 'walk_in' | 'counter';
export type DutyStatus = 'on_duty' | 'break' | 'off';
export type EventSource = 'button' | 'voice' | 'watchdog' | 'system';
export type PaymentMethod = 'upi' | 'cash';

export interface Service {
  id: string;
  name: string;
  pricePaise: number;
  baseMin: number;
  bufferMin: number;
  stationType: string | null;
  isAddonAllowed: boolean;
}

export interface Barber {
  id: string;
  name: string;
  /** The barber's own chair; Counter Board lanes follow it (M0-D). Null = no fixed chair. */
  chairNo: number | null;
  speedFactor: number; // s_b, 1.0 in Stage 1
  skills: string[]; // service ids
}

export interface DutyPeriod {
  id: string;
  barberId: string;
  status: DutyStatus;
  startsAt: Instant;
  endsAt: Instant | null; // null = open-ended
}

export interface BookingItem {
  serviceId: string;
  pricePaise: number;
  plannedMin: number;
  addedMidChair: boolean;
}

export interface Booking {
  id: string;
  shopId: string;
  code: string;
  customerId: string | null;
  customerName: string;
  barberId: string | null;
  anyBarber: boolean;
  source: BookingSource;
  status: BookingStatus;
  slotStart: Instant; // S_k, the booked start
  plannedEnd: Instant; // end of SOLD time (DB-guarded, M0-Q1)
  expectedEnd: Instant; // live, mutable end (add-ons, watchdog)
  items: BookingItem[];
  totalPaise: number;
  billingPending: boolean;
  paymentMissing: boolean;
  checkinRequestedAt: Instant | null;
  arrivedAt: Instant | null;
  startedAt: Instant | null;
  endedAt: Instant | null;
  extensions: number;
  watchdogAckedAt: Instant | null;
  lateMoves: number;
  travelMin: number | null; // customer's travel estimate at booking (no location stored)
  lastNotifiedDelayMin: number;
  delayAlertsSent: number;
  leaveReminderSentAt: Instant | null;
}

export interface Payment {
  id: string;
  bookingId: string;
  amountPaise: number;
  method: PaymentMethod;
  loggedBy: string | null;
  loggedAt: Instant;
}

export interface BookingEvent {
  id: string;
  bookingId: string;
  command: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  actorId: string | null;
  source: EventSource;
  at: Instant;
}

export interface Hold {
  shopId: string;
  barberId: string;
  slotStart: Instant;
  customerId: string;
  expiresAt: Instant;
}

export interface Shop {
  id: string;
  timezone: string;
  chairs: number; // chairs usable today, C
  stations: Record<string, number>; // station type → count
  open: Interval[]; // today's open intervals
}

/** Everything core needs to reason about one shop's day. */
export interface ShopState {
  shop: Shop;
  services: Service[];
  barbers: Barber[];
  duty: DutyPeriod[];
  bookings: Booking[];
  holds: Hold[];
}
