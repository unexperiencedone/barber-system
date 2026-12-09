/**
 * Server-side data for screens. Reads come from @barber/db; EVERY time calculation comes from @barber/core.
 * This file only wires the two together.
 */
import 'server-only';
import {
  addableServices,
  counterView,
  createTravel,
  defaultParams,
  earliestSlot,
  fetchNearbySalons,
  fetchRoute,
  withoutPartners,
  findSlots,
  nextFree,
  nearbyArea,
  openState,
  pinState,
  rankNearby,
  serviceDuration,
  servicesById,
  timeToLeave,
  toMinutes,
  trackerView,
  type LatLng,
  type ShopState,
} from '@barber/core';
import { loadShopState, shopsNear, type Db } from '@barber/db';
import { DEFAULT_TILE, SERVICE_TILES, type TileKey } from './settings';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One provider per server process, so the 10-min travel cache is shared across requests (D6). */
const travel = createTravel({ apiKey: process.env.GOOGLE_ROUTES_API_KEY, fetch, now: () => Date.now() });

export const isTile = (k: unknown): k is TileKey => SERVICE_TILES.some((t) => t.key === k);

/** Service ids for a tile in this shop's catalogue, or null if the shop doesn't offer all of them. */
export function tileServices(state: ShopState, tile: TileKey): string[] | null {
  const names = SERVICE_TILES.find((t) => t.key === tile)!.services as readonly string[];
  const ids = names.map((n) => state.services.find((s) => s.name === n)?.id);
  return ids.every(Boolean) ? (ids as string[]) : null;
}

/** Our salons near you (core nearbyArea, M0-U): all within 3 km, or the nearest few up to 15 km when that's thin. */
const nearShops = async (db: Db, origin: LatLng) =>
  nearbyArea(await shopsNear(db, origin, defaultParams.nearbyMaxKm), (s) => s.distance_km);

/** Sort key for "opens soonest": open-but-full and never-opening salons go last. */
const opensKey = (h: ReturnType<typeof openState>) =>
  h.open || h.opensAt === null ? Number.MAX_SAFE_INTEGER : h.opensAt;

/** "Free near you" + hero card (§3.5): every nearby shop ranked by minutes until you're in the chair. */
export async function nearby(db: Db, origin: LatLng, tile: TileKey, now: number) {
  const shops = await nearShops(db, origin);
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
        distanceKm: times.get(s.id)!.distanceKm, // by road (Routes), straight line only if Routes fails
        travelMin: times.get(s.id)!.minutes,
        rating: s.rating,
        earliestStart: (from: number) => earliestSlot(day.state, ids, now, from)?.start ?? null,
        extra: {
          info: day.info,
          at: { lat: s.lat, lng: s.lng }, // for the Home map pins
          services: day.state.services, // for the rates board
          pricePaise: services.reduce((sum, x) => sum + x.pricePaise, 0),
          travelSource: times.get(s.id)!.source,
        },
      },
    ];
  });
  const extra = new Map(candidates.map((c) => [c.shopId, c.extra]));
  const ranked = rankNearby(candidates, now).map((r) => ({ ...r, ...extra.get(r.shopId)! }));
  // M0-M: salons with no chair you can reach today still show, by their opening hours (closed → when it opens;
  // open but full → no chair today), after the ranked ones: soonest opening first, then nearest.
  const shown = new Set(ranked.map((r) => r.shopId));
  const later = candidates
    .filter((c) => !shown.has(c.shopId))
    .map((c) => ({
      shopId: c.shopId,
      distanceKm: c.distanceKm,
      travelMin: c.travelMin,
      info: c.extra.info,
      hours: openState(c.extra.info.openHours, now, c.extra.info.timezone),
    }))
    .sort((a, b) => opensKey(a.hours) - opensKey(b.hours) || a.distanceKm - b.distanceKm);
  return { ranked, later };
}

export type Me = { name: string; email: string; photo: string | null };
const GOOGLE_PHOTO = /^https:\/\/lh3\.googleusercontent\.com\//; // only Google's photo host (next.config images)

/** The signed-in person as Google gave them (name, email, profile photo), or null when signed out. */
export async function me(db: Db): Promise<Me | null> {
  const { data } = await db.auth.getUser();
  const u = data.user;
  if (!u) return null;
  const m = u.user_metadata as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const photo = m.avatar_url ?? m.picture ?? null;
  return {
    name: m.full_name ?? m.name ?? '',
    email: u.email ?? u.phone ?? '',
    photo: photo && GOOGLE_PHOTO.test(photo) ? photo : null,
  };
}

/** Last completed visits, one per (shop, service set): Home "Previous bookings" wallet + Rebook (§3.6). */
export async function previousBookings(db: Db) {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return [];
  const { data } = await db
    .from('bookings')
    .select(
      'id, shop_id, slot_start, total_paise, shops(name, slug, photos, timezone), booking_items(service_id, services(name))',
    )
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
      photos: b.shops?.photos ?? [],
      timezone: b.shops?.timezone ?? 'Asia/Kolkata',
      at: Date.parse(b.slot_start),
      totalPaise: b.total_paise,
      serviceIds: b.booking_items.map((i) => i.service_id),
      services: b.booking_items.map((i) => i.services?.name ?? '').sort(),
    }))
    .filter((b) => {
      const key = `${b.shopId}:${b.services.join('+')}`;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, defaultParams.rebookCount);
}

/** A finished booking (done, cancelled or missed) for its details page; RLS: the customer's own only. */
export async function pastBooking(db: Db, bookingId: string) {
  if (!UUID.test(bookingId)) return null;
  const { data } = await db
    .from('bookings')
    .select(
      'id, code, status, slot_start, started_at, ended_at, total_paise, shop_id, barbers(name), shops(name, slug, address, photos, timezone), booking_items(service_id, price_paise, services(name)), payments(method)',
    )
    .eq('id', bookingId)
    .maybeSingle();
  if (!data || !['completed', 'cancelled', 'no_show'].includes(data.status)) return null;
  return {
    id: data.id,
    code: data.code,
    status: data.status,
    at: Date.parse(data.slot_start),
    startedAt: data.started_at ? Date.parse(data.started_at) : null,
    endedAt: data.ended_at ? Date.parse(data.ended_at) : null,
    // whole minutes in the chair (core does the arithmetic; the golden rule)
    minutes:
      data.started_at && data.ended_at
        ? Math.round(toMinutes(Date.parse(data.ended_at) - Date.parse(data.started_at)))
        : null,
    barberName: data.barbers?.name ?? null,
    totalPaise: data.total_paise,
    shopId: data.shop_id,
    shop: data.shops,
    items: data.booking_items.map((i) => ({
      id: i.service_id,
      name: i.services?.name ?? '',
      pricePaise: i.price_paise,
    })),
    method: data.payments?.[0]?.method ?? null,
  };
}

/** Road route for the tracker map, cached 10 min per (origin cell, shop) like travel times (D6). */
const routes = new Map<string, { value: Awaited<ReturnType<typeof fetchRoute>>; expires: number }>();
export async function routeTo(origin: LatLng, shop: { id: string; lat: number; lng: number }) {
  const cell = (x: number) => Math.round(x / defaultParams.travelCacheCellDeg);
  const key = `${cell(origin.lat)}:${cell(origin.lng)}:${shop.id}@${shop.lat},${shop.lng}`; // a moved salon re-routes
  const hit = routes.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await fetchRoute({ apiKey: process.env.GOOGLE_ROUTES_API_KEY, fetch }, origin, shop);
  routes.set(key, { value, expires: Date.now() + defaultParams.travelCacheMin * 60_000 });
  return value;
}

/** The tile matching a previous visit's services ("default = last service"). */
export const tileFor = (services: string[] | undefined): TileKey =>
  SERVICE_TILES.find((t) => [...t.services].sort().join('+') === services?.join('+'))?.key ?? DEFAULT_TILE;

/** Maps tab (C1b): nearby shops with their pin state (§3.4) for one service tile, plus photo and price. */
export async function mapPins(db: Db, origin: LatLng, now: number, tile: TileKey = DEFAULT_TILE) {
  const shops = await nearShops(db, origin);
  const road = await travel.estimate(
    origin,
    shops.map((s) => ({ id: s.id, at: { lat: s.lat, lng: s.lng } })),
  );
  return Promise.all(
    shops.map(async (s) => {
      const day = await loadShopState(db, s.id, now);
      const ids = day && tileServices(day.state, tile);
      const next = day && ids ? nextFree(day.state, ids, now) : null;
      return {
        ...s,
        distance_km: road.get(s.id)!.distanceKm, // by road, not as the crow flies
        next,
        pin: pinState(next, now),
        timezone: day?.info.timezone ?? 'Asia/Kolkata',
        photos: day?.info.photos ?? [],
        pricePaise:
          day && ids ? servicesById(day.state, ids).reduce((sum, x) => sum + x.pricePaise, 0) : null,
      };
    }),
  );
}

/**
 * Shop page / booking: catalogue, live next free, today's slots for a set of services, and chair statuses.
 * `serviceIds` (C3 checklist) wins over `tile` when given; unknown ids are dropped.
 */
export async function shopDay(
  db: Db,
  shopId: string,
  now: number,
  tile: TileKey = DEFAULT_TILE,
  serviceIds?: string[],
) {
  if (!UUID.test(shopId)) return null; // a typo'd or old link is a 404, not a Postgres cast error
  const day = await loadShopState(db, shopId, now);
  if (!day) return null;
  const picked = serviceIds?.filter((id) => day.state.services.some((s) => s.id === id));
  const ids = picked?.length ? picked : tileServices(day.state, tile);
  const services = ids ? servicesById(day.state, ids) : [];
  return {
    ...day,
    tileIds: ids,
    durationMin: services.length ? serviceDuration(services) : null,
    pricePaise: services.reduce((sum, s) => sum + s.pricePaise, 0),
    slots: ids ? findSlots(day.state, ids, now) : [],
    // customer side: chair number and status only, never the barber's or customer's name
    chairs: counterView(day.state, now).lanes.map((l, i) => ({
      chairNo: l.chairNo ?? i + 1,
      status: l.status,
    })),
  };
}

/** Travel minutes from `origin` to one shop (D6), and "leave home" for a seat time (core timeToLeave). */
export async function travelTo(origin: LatLng, shop: { id: string; lat: number; lng: number }) {
  const est = (await travel.estimate(origin, [{ id: shop.id, at: { lat: shop.lat, lng: shop.lng } }])).get(
    shop.id,
  )!;
  return {
    minutes: est.minutes,
    distanceKm: est.distanceKm, // by road (straight line only if Routes fails)
    leaveFor: (seatAt: number) => timeToLeave(seatAt, est.minutes),
  };
}

export async function tracker(db: Db, bookingId: string, now: number) {
  const { data } = await db.from('bookings').select('shop_id').eq('id', bookingId).maybeSingle();
  if (!data) return null;
  const day = await loadShopState(db, data.shop_id, now);
  const view = day && trackerView(day.state, bookingId, now);
  return (
    view && {
      view,
      info: day.info,
      services: day.state.services,
      // what the customer could still add without moving anyone (core add_service fit mode)
      addable: addableServices(day.state, bookingId, now).map((x) => ({
        id: x.id,
        name: x.name,
        pricePaise: x.pricePaise,
        minutes: x.baseMin,
      })),
    }
  );
}

/** The signed-in customer's soonest live booking (Home live card), or null. */
export async function liveBooking(db: Db, now: number) {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db
    .from('bookings')
    .select('id')
    .eq('customer_id', auth.user.id)
    .in('status', ['confirmed', 'arrived', 'in_service'])
    .order('slot_start')
    .limit(1)
    .maybeSingle();
  return data && tracker(db, data.id, now);
}

/** One shop's day for staff screens. Access is checked by the shop layout (lib/access.ts) and by RLS. */
export async function staffDay(db: Db, shopId: string, now: number) {
  return loadShopState(db, shopId, now);
}

/** Has the customer already told the shop "I'm on my way" for this booking? (events are staff-readable only) */
export async function onWaySent(bookingId: string) {
  const { adminDb } = await import('./server/admin');
  const { count } = await adminDb()
    .from('booking_events')
    .select('id', { count: 'exact', head: true })
    .eq('booking_id', bookingId)
    .eq('command', 'on_my_way');
  return (count ?? 0) > 0;
}

/**
 * Salons Google knows near `origin` that aren't on SalonChalo (Maps tab; core `fetchNearbySalons`). Not cached:
 * Google's terms only let us keep place ids, so each Maps tab load is one Nearby Search (Pro fields only).
 */
export async function googleSalons(origin: LatLng, partners: LatLng[]) {
  const found = await fetchNearbySalons({ apiKey: process.env.GOOGLE_ROUTES_API_KEY, fetch }, origin);
  const list = withoutPartners(found, partners);
  // distance and time by road from where you are (same Routes matrix + 10-min cache as our salons), nearest first
  const road = await travel.estimate(
    origin,
    list.map((g) => ({ id: `g:${g.placeId}`, at: g.at })),
  );
  return list
    .map((g) => {
      const r = road.get(`g:${g.placeId}`)!;
      return { ...g, distanceKm: r.distanceKm, travelMin: r.minutes };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Home: salons Google lists near you that aren't on SalonChalo, nearest by road first (no chair times). */
export async function otherSalons(db: Db, origin: LatLng) {
  const ours = await nearShops(db, origin);
  return googleSalons(
    origin,
    ours.map((s) => ({ lat: s.lat, lng: s.lng })),
  );
}
