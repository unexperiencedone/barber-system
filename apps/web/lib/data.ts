/**
 * Server-side data for screens. Reads come from @barber/db; EVERY time calculation comes from @barber/core.
 * This file only wires the two together.
 */
import 'server-only';
import {
  counterView,
  createTravel,
  defaultParams,
  earliestSlot,
  findSlots,
  nextFree,
  pinState,
  rankNearby,
  serviceDuration,
  servicesById,
  trackerView,
  type LatLng,
  type ShopState,
} from '@barber/core';
import { loadShopState, shopsNear, type Db } from '@barber/db';
import { DEFAULT_TILE, SERVICE_TILES, type TileKey } from './settings';

/** One provider per server process, so the 10-min travel cache is shared across requests (D6). */
const travel = createTravel({ apiKey: process.env.GOOGLE_ROUTES_API_KEY, fetch, now: () => Date.now() });

export const isTile = (k: unknown): k is TileKey => SERVICE_TILES.some((t) => t.key === k);

/** Service ids for a tile in this shop's catalogue, or null if the shop doesn't offer all of them. */
export function tileServices(state: ShopState, tile: TileKey): string[] | null {
  const names = SERVICE_TILES.find((t) => t.key === tile)!.services as readonly string[];
  const ids = names.map((n) => state.services.find((s) => s.name === n)?.id);
  return ids.every(Boolean) ? (ids as string[]) : null;
}

/** "Free near you" + hero card (§3.5): every nearby shop ranked by minutes until you're in the chair. */
export async function nearby(db: Db, origin: LatLng, tile: TileKey, now: number) {
  const shops = await shopsNear(db, origin, defaultParams.nearbyRadiusKm);
  const [times, loaded] = await Promise.all([
    travel.estimate(
      origin,
      shops.map((s) => ({ id: s.id, at: { lat: s.lat, lng: s.lng } })),
    ),
    Promise.all(shops.map((s) => loadShopState(db, s.id, now))),
  ]);
  const candidates = shops.flatMap((s, i) => {
    const day = loaded[i];
    const ids = day && tileServices(day.state, tile);
    if (!day || !ids) return [];
    const services = servicesById(day.state, ids);
    return [
      {
        shopId: s.id,
        distanceKm: s.distance_km,
        travelMin: times.get(s.id)!.minutes,
        rating: s.rating,
        earliestStart: (from: number) => earliestSlot(day.state, ids, now, from)?.start ?? null,
        extra: {
          info: day.info,
          pricePaise: services.reduce((sum, x) => sum + x.pricePaise, 0),
          travelSource: times.get(s.id)!.source,
        },
      },
    ];
  });
  const extra = new Map(candidates.map((c) => [c.shopId, c.extra]));
  return rankNearby(candidates, now).map((r) => ({ ...r, ...extra.get(r.shopId)! }));
}

/** Last completed visits, one per (shop, service set) — Home "Previous bookings" + Rebook (§3.6). */
export async function previousBookings(db: Db) {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return [];
  const { data } = await db
    .from('bookings')
    .select('id, shop_id, slot_start, shops(name, slug), booking_items(services(name))')
    .eq('customer_id', auth.user.id)
    .eq('status', 'completed')
    .order('slot_start', { ascending: false })
    .limit(20);
  const seen = new Set<string>();
  return (data ?? [])
    .map((b) => ({
      bookingId: b.id,
      shopId: b.shop_id,
      shopName: b.shops?.name ?? '',
      shopSlug: b.shops?.slug ?? '',
      services: b.booking_items.map((i) => i.services?.name ?? '').sort(),
    }))
    .filter((b) => {
      const key = `${b.shopId}:${b.services.join('+')}`;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, defaultParams.rebookCount);
}

/** The tile matching a previous visit's services ("default = last service"). */
export const tileFor = (services: string[] | undefined): TileKey =>
  SERVICE_TILES.find((t) => [...t.services].sort().join('+') === services?.join('+'))?.key ?? DEFAULT_TILE;

/** Maps tab: nearby shops with their pin state (§3.4). */
export async function mapPins(db: Db, origin: LatLng, now: number) {
  const shops = await shopsNear(db, origin, defaultParams.nearbyRadiusKm);
  return Promise.all(
    shops.map(async (s) => {
      const day = await loadShopState(db, s.id, now);
      const ids = day && tileServices(day.state, DEFAULT_TILE);
      const next = day && ids ? nextFree(day.state, ids, now) : null;
      return { ...s, next, pin: pinState(next, now), timezone: day?.info.timezone ?? 'Asia/Kolkata' };
    }),
  );
}

/** Shop page / booking: catalogue, live next free, and today's slots for a set of services. */
export async function shopDay(db: Db, shopId: string, now: number, tile: TileKey = DEFAULT_TILE) {
  const day = await loadShopState(db, shopId, now);
  if (!day) return null;
  const ids = tileServices(day.state, tile);
  const services = ids ? servicesById(day.state, ids) : [];
  return {
    ...day,
    tileIds: ids,
    durationMin: services.length ? serviceDuration(services) : null,
    pricePaise: services.reduce((sum, s) => sum + s.pricePaise, 0),
    slots: ids ? findSlots(day.state, ids, now) : [],
  };
}

export async function tracker(db: Db, bookingId: string, now: number) {
  const { data } = await db.from('bookings').select('shop_id').eq('id', bookingId).maybeSingle();
  if (!data) return null;
  const day = await loadShopState(db, data.shop_id, now);
  const view = day && trackerView(day.state, bookingId, now);
  return view && { view, info: day.info };
}

/** Counter Board for staff; null when the visitor isn't staff of this shop. */
export async function counter(db: Db, shopId: string, now: number) {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data: roles } = await db
    .from('memberships')
    .select('role')
    .eq('user_id', auth.user.id)
    .or(`shop_id.eq.${shopId},role.eq.super_admin`);
  if (!roles?.length) return null;
  const day = await loadShopState(db, shopId, now);
  return day && { view: counterView(day.state, now), info: day.info, state: day.state };
}
