/** Load one shop's day from Postgres into core's ShopState (via the shop_day_state RPC, see migrations). */
import {
  localParts,
  atLocal,
  minutes,
  openIntervals,
  type Booking,
  type DutyPeriod,
  type Instant,
  type OpenHours,
  type ShopState,
} from '@barber/core';
import type { Db } from './client';

type Iso = string;

/** Booking fields that arrive as ISO strings and become epoch-ms instants. */
const BOOKING_TIMES = [
  'slotStart',
  'plannedEnd',
  'expectedEnd',
  'checkinRequestedAt',
  'arrivedAt',
  'startedAt',
  'endedAt',
  'watchdogAckedAt',
  'leaveReminderSentAt',
] as const;
type TimeKey = (typeof BOOKING_TIMES)[number];
type RawBooking = Omit<Booking, TimeKey> & Record<TimeKey, Iso | null>;

interface RawDayState {
  shop: {
    id: string;
    slug: string;
    name: string;
    address: string;
    timezone: string;
    chairs: number;
    open_hours: OpenHours;
    lat: number;
    lng: number;
    rating: number | null;
    photos: string[]; // public paths or URLs, first = cover
    upi_id: string | null;
    keep_open: boolean;
    day_closed: boolean;
  };
  stations: Record<string, number>;
  services: ShopState['services'];
  barbers: (Omit<ShopState['barbers'][number], 'speedFactor'> & { speedFactor: number | string })[];
  duty: (Omit<DutyPeriod, 'startsAt' | 'endsAt'> & { startsAt: Iso; endsAt: Iso | null })[];
  bookings: RawBooking[];
}

/** Shop details shown on screens, alongside the computable state. */
export type ShopInfo = Omit<RawDayState['shop'], 'open_hours' | 'keep_open' | 'day_closed'> & {
  openHours: OpenHours;
  keepOpen: boolean;
  /** Today's day_ledger is closed (auto-close ran, §9.1). */
  dayClosed: boolean;
};

const tn = (iso: Iso | null): Instant | null => (iso === null ? null : Date.parse(iso));
const times = (b: RawBooking) =>
  Object.fromEntries(BOOKING_TIMES.map((k) => [k, tn(b[k])])) as Record<TimeKey, Instant | null>;

/** Map the RPC's JSON into core types. Pure, so it is unit-testable without a database. */
export function toShopState(raw: RawDayState, now: Instant): { state: ShopState; info: ShopInfo } {
  const { open_hours, keep_open, day_closed, ...shop } = raw.shop;
  const state: ShopState = {
    shop: {
      id: shop.id,
      timezone: shop.timezone,
      chairs: shop.chairs,
      stations: raw.stations,
      open: openIntervals(open_hours, now, shop.timezone),
    },
    services: raw.services,
    barbers: raw.barbers.map((b) => ({ ...b, speedFactor: Number(b.speedFactor) })),
    duty: raw.duty.map((d) => ({ ...d, startsAt: Date.parse(d.startsAt), endsAt: tn(d.endsAt) })),
    bookings: raw.bookings.map((b) => ({ ...b, ...times(b) }) as Booking),
    holds: [], // Redis, Milestone 2 (decision T4)
  };
  return {
    state,
    info: { ...shop, openHours: open_hours, keepOpen: keep_open, dayClosed: day_closed ?? false },
  };
}

/** The shop-local day containing `now`, as UTC instants. */
export function localDay(now: Instant, timeZone: string): { from: Instant; to: Instant } {
  const from = atLocal(localParts(now, timeZone).date, '00:00', timeZone);
  return { from, to: from + minutes(24 * 60) };
}

/** Today's state for one shop, or null if the shop doesn't exist / isn't visible. */
export async function loadShopState(db: Db, shopId: string, now: Instant, timeZone = 'Asia/Kolkata') {
  const { from, to } = localDay(now, timeZone);
  const { data, error } = await db.rpc('shop_day_state', {
    p_shop_id: shopId,
    p_from: new Date(from).toISOString(),
    p_to: new Date(to).toISOString(),
  });
  if (error) throw error;
  return data ? toShopState(data as unknown as RawDayState, now) : null;
}

/** Active shops within a radius, nearest first. */
export async function shopsNear(db: Db, at: { lat: number; lng: number }, radiusKm: number) {
  const { data, error } = await db.rpc('shops_near', { p_lat: at.lat, p_lng: at.lng, p_radius_km: radiusKm });
  if (error) throw error;
  return data;
}
