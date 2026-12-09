/**
 * The desktop map's reach ring (M0-S, Citymapper-style): "these salons are within N min ride". N is the smallest
 * step that takes in at least `atLeast` salons, so the ring sits inside the opening view (which frames the nearest
 * few); its edge runs through the farthest salon within N minutes. Uses the road trips we already have (traffic-
 * aware travel), no extra API call. Null when there are too few trips to say anything.
 */
export function reachRing(
  trips: readonly { distanceKm: number; travelMin: number }[],
  steps: readonly number[] = [2, 5, 10, 15],
  atLeast = 4,
): { minutes: number; km: number } | null {
  for (const minutes of steps) {
    const within = trips.filter((t) => t.distanceKm > 0 && t.travelMin <= minutes);
    if (within.length >= atLeast) return { minutes, km: Math.max(...within.map((t) => t.distanceKm)) };
  }
  return null;
}
