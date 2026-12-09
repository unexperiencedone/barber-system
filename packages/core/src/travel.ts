/**
 * Travel time (decision D6): Google Routes API (traffic-aware), cached per (origin cell, shop),
 * with a straight-line fallback: distance ÷ 15 km/h, rounded UP to 5 min.
 * No SDK: the Routes call uses an injected `fetch`, so core stays dependency-free (T3).
 */
import { defaultParams, type Params } from './config';
import { ceilStep, minutes, type Instant } from './time';

export interface LatLng {
  lat: number;
  lng: number;
}
export interface Destination {
  id: string;
  at: LatLng;
}
export interface TravelEstimate {
  minutes: number;
  distanceKm: number;
  source: 'routes' | 'straight_line';
}

export interface TravelTimeProvider {
  estimate(origin: LatLng, destinations: Destination[]): Promise<Map<string, TravelEstimate>>;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function straightLineTravel(p: Params = defaultParams): TravelTimeProvider {
  return {
    async estimate(origin, destinations) {
      return new Map(
        destinations.map((d) => {
          const km = haversineKm(origin, d.at);
          return [
            d.id,
            {
              minutes: ceilStep((km / p.travelFallbackKmh) * 60, p.durationStepMin),
              distanceKm: km,
              source: 'straight_line',
            },
          ];
        }),
      );
    },
  };
}

export type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

interface RouteMatrixElement {
  destinationIndex: number;
  duration?: string; // "754s"
  distanceMeters?: number;
  condition?: string;
}

const ROUTES_URL = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const waypoint = (p: LatLng) => ({
  waypoint: { location: { latLng: { latitude: p.lat, longitude: p.lng } } },
});

/** Traffic-aware two-wheeler times from the Routes API. Falls back per destination (or entirely) on any error. */
export function googleRoutesTravel(o: {
  apiKey: string;
  fetch: Fetch;
  fallback?: TravelTimeProvider;
  params?: Params;
}): TravelTimeProvider {
  const fallback = o.fallback ?? straightLineTravel(o.params);
  return {
    async estimate(origin, destinations) {
      const result = await fallback.estimate(origin, destinations);
      try {
        const res = await o.fetch(ROUTES_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': o.apiKey,
            'X-Goog-FieldMask': 'destinationIndex,duration,distanceMeters,condition',
          },
          body: JSON.stringify({
            origins: [waypoint(origin)],
            destinations: destinations.map((d) => waypoint(d.at)),
            travelMode: 'TWO_WHEELER',
            routingPreference: 'TRAFFIC_AWARE',
          }),
        });
        if (!res.ok) return result;
        for (const el of (await res.json()) as RouteMatrixElement[]) {
          const dest = destinations[el.destinationIndex];
          if (!dest || el.condition !== 'ROUTE_EXISTS' || !el.duration) continue;
          result.set(dest.id, {
            minutes: Math.ceil(Number.parseInt(el.duration, 10) / 60),
            distanceKm: (el.distanceMeters ?? 0) / 1000,
            source: 'routes',
          });
        }
      } catch {
        // network error: keep the straight-line estimates
      }
      return result;
    },
  };
}

/** Cache estimates for `travelCacheMin` per (origin grid cell, destination). The clock is injected. */
export function cachedTravel(
  provider: TravelTimeProvider,
  now: () => Instant,
  p: Params = defaultParams,
): TravelTimeProvider {
  const cache = new Map<string, { value: TravelEstimate; expires: Instant }>();
  const cell = (x: number) => Math.round(x / p.travelCacheCellDeg);
  return {
    async estimate(origin, destinations) {
      // the destination's position is in the key too, so a salon that moves isn't served its old road time
      const key = (d: Destination) =>
        `${cell(origin.lat)}:${cell(origin.lng)}:${d.id}@${d.at.lat},${d.at.lng}`;
      const t = now();
      const missing = destinations.filter((d) => !((cache.get(key(d))?.expires ?? 0) > t));
      if (missing.length) {
        const fresh = await provider.estimate(origin, missing);
        for (const d of missing)
          cache.set(key(d), { value: fresh.get(d.id)!, expires: t + minutes(p.travelCacheMin) });
      }
      return new Map(destinations.map((d) => [d.id, cache.get(key(d))!.value]));
    },
  };
}

/** The provider to use: Routes + cache when an API key exists, otherwise straight line. */
export function createTravel(o: {
  apiKey?: string | null;
  fetch?: Fetch;
  now: () => Instant;
  params?: Params;
}): TravelTimeProvider {
  if (!o.apiKey || !o.fetch) return straightLineTravel(o.params);
  return cachedTravel(
    googleRoutesTravel({ apiKey: o.apiKey, fetch: o.fetch, ...(o.params ? { params: o.params } : {}) }),
    o.now,
    o.params,
  );
}
