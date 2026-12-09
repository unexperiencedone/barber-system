/** "Currently free slots near you" and the Home hero card (formulae §3.5). */
import { defaultParams, type Params } from './config';
import { ceilStep, minutes, toMinutes, type Instant } from './time';

export interface NearbyShop {
  shopId: string;
  distanceKm: number;
  travelMin: number;
  rating: number | null;
  /** Earliest feasible start ≥ `from` for the chosen service (any barber), from `earliestSlot`. */
  earliestStart: (from: Instant) => Instant | null;
}

export interface NearbyResult {
  shopId: string;
  distanceKm: number;
  travelMin: number;
  arriveAt: Instant;
  seatAt: Instant;
  waitMin: number;
  /** Minutes until you're in the chair: travel + margin + wait. */
  score: number;
  /** When to leave to make `seatAt` (the hero card's "Leave by"). */
  leaveBy: Instant;
}

/**
 * Which salons count as near you (M0-U): every one within `nearbyRadiusKm`; when that's fewer than `nearbyCount`,
 * the nearest ones beyond it too (up to `nearbyMaxKm`), so Home is never empty just because the closest salon is
 * 4 km away. Nearest first; `km` reads a shop's straight-line distance.
 */
export function nearbyArea<T>(shops: readonly T[], km: (s: T) => number, p: Params = defaultParams): T[] {
  const sorted = shops.filter((s) => km(s) <= p.nearbyMaxKm).sort((a, b) => km(a) - km(b));
  const inside = sorted.filter((s) => km(s) <= p.nearbyRadiusKm);
  return inside.length >= p.nearbyCount ? inside : sorted.slice(0, p.nearbyCount);
}

/**
 * Rank by Score ascending; tie-break shorter travel, then higher rating. Distance alone never ranks. Which shops
 * take part is `nearbyArea`'s job; this only drops any past `nearbyMaxKm`.
 */
export function rankNearby(shops: NearbyShop[], now: Instant, p: Params = defaultParams): NearbyResult[] {
  return shops
    .filter((s) => s.distanceKm <= p.nearbyMaxKm)
    .flatMap((s) => {
      const arriveAt = now + minutes(s.travelMin + p.leaveMarginMin);
      const seatAt = s.earliestStart(arriveAt);
      if (seatAt === null) return [];
      const result: NearbyResult & { rating: number } = {
        shopId: s.shopId,
        distanceKm: s.distanceKm,
        travelMin: s.travelMin,
        arriveAt,
        seatAt,
        // whole minutes, rounded up: "now" is rarely on a minute boundary
        waitMin: ceilStep(toMinutes(seatAt - arriveAt), 1),
        score: ceilStep(toMinutes(seatAt - now), 1),
        leaveBy: seatAt - minutes(s.travelMin + p.leaveMarginMin),
        rating: s.rating ?? 0,
      };
      return [result];
    })
    .sort((a, b) => a.score - b.score || a.travelMin - b.travelMin || b.rating - a.rating)
    .slice(0, p.nearbyCount)
    .map(({ rating: _rating, ...r }) => r);
}
