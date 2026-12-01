/**
 * The road route for the tracker's full-screen map: one traffic-aware two-wheeler route (Routes API
 * computeRoutes) as an encoded polyline, decoded here so the browser only draws points. No key → no line.
 * With it come Google's live speed readings along the line (TRAFFIC_ON_POLYLINE), so the map can colour each
 * stretch, and `routeTone`, which turns the customer's situation into one colour for the route's glow.
 */
import { minutes as mins, type Instant } from './time';
import type { Fetch, LatLng } from './travel';

export type Speed = 'normal' | 'slow' | 'jam';
/** Path points [from, to] (inclusive indices into `path`) share one speed. */
export interface TrafficSpan {
  from: number;
  to: number;
  speed: Speed;
}

export interface RouteLine {
  path: LatLng[];
  minutes: number;
  distanceKm: number;
  /** Covers the whole path; one `normal` span when Google sends no readings. */
  traffic: TrafficSpan[];
}

type Interval = { startPolylinePointIndex?: number; endPolylinePointIndex?: number; speed?: string };
const SPEED: Record<string, Speed> = { SLOW: 'slow', TRAFFIC_JAM: 'jam' };

/** Google's speed reading intervals → spans over the decoded path (index 0 is omitted in JSON; missing = normal). */
export function trafficSpans(intervals: Interval[] | undefined, points: number): TrafficSpan[] {
  const last = Math.max(0, points - 1);
  const spans = (intervals ?? [])
    .map((i) => ({
      from: Math.min(i.startPolylinePointIndex ?? 0, last),
      to: Math.min(i.endPolylinePointIndex ?? last, last),
      speed: SPEED[i.speed ?? ''] ?? ('normal' as Speed),
    }))
    .filter((x) => x.to > x.from);
  return spans.length ? spans : [{ from: 0, to: last, speed: 'normal' }];
}

/**
 * What the route's glow says (user, 1 Dec 2026: colour by the customer's status, distance and road):
 * `here` checked in / in the chair (no route) · `late` leaving now can't reach the chair time by road ·
 * `soon` within `soonMin` of the leave time, or past it · `ok` plenty of time.
 */
export type RouteTone = 'ok' | 'soon' | 'late' | 'here';
export function routeTone(
  a: { status: string; now: Instant; leaveAt: Instant | null; chairAt: Instant; roadMin: number | null },
  soonMin = 5,
): RouteTone {
  if (a.status === 'arrived' || a.status === 'in_service') return 'here';
  if (a.roadMin !== null && a.now + mins(a.roadMin) > a.chairAt) return 'late';
  if (a.leaveAt !== null && a.now >= a.leaveAt - mins(soonMin)) return 'soon';
  return 'ok';
}

const ROUTE_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const point = (p: LatLng) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });

/** Google's encoded polyline format (precision 5). */
export function decodePolyline(encoded: string): LatLng[] {
  const path: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(i++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && i < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < encoded.length) {
    lat += next();
    lng += next();
    path.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return path;
}

export async function fetchRoute(
  o: { apiKey: string | null | undefined; fetch: Fetch },
  from: LatLng,
  to: LatLng,
): Promise<RouteLine | null> {
  if (!o.apiKey) return null;
  try {
    const res = await o.fetch(ROUTE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': o.apiKey,
        'X-Goog-FieldMask':
          'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals',
      },
      body: JSON.stringify({
        origin: point(from),
        destination: point(to),
        travelMode: 'TWO_WHEELER',
        routingPreference: 'TRAFFIC_AWARE',
        extraComputations: ['TRAFFIC_ON_POLYLINE'],
      }),
    });
    if (!res.ok) return null;
    const route = ((await res.json()) as { routes?: RouteJson[] }).routes?.[0];
    if (!route?.polyline?.encodedPolyline) return null;
    const path = decodePolyline(route.polyline.encodedPolyline);
    return {
      path,
      minutes: Math.ceil(Number.parseInt(route.duration ?? '0', 10) / 60),
      distanceKm: (route.distanceMeters ?? 0) / 1000,
      traffic: trafficSpans(route.travelAdvisory?.speedReadingIntervals, path.length),
    };
  } catch {
    return null;
  }
}

interface RouteJson {
  duration?: string;
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { speedReadingIntervals?: Interval[] };
}
