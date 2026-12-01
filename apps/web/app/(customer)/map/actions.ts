'use server';

import { haversineKm, type LatLng, type RouteLine } from '@barber/core';
import { routeTo } from '@/lib/data';
import { origin } from '@/lib/origin';

const NEAR_KM = 15; // only salons around you: this must not become a free routing API

/** Road route from where you are to the salon picked on the Maps tab (traffic-aware, cached 10 min like D6). */
export async function routeToSalon(id: string, to: LatLng): Promise<RouteLine | null> {
  const ok = (n: unknown, max: number): n is number =>
    typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;
  if (typeof id !== 'string' || id.length > 200 || !ok(to?.lat, 90) || !ok(to?.lng, 180)) return null;
  const from = await origin();
  if (haversineKm(from, to) > NEAR_KM) return null;
  return routeTo(from, { id, lat: to.lat, lng: to.lng });
}
