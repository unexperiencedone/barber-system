/**
 * Where the customer is (architecture §6): the browser sends its position as the short-lived `sc_loc` cookie,
 * rounded to ~100 m. The server only uses it for this request (travel times, ranking) and never stores it.
 * No cookie = the default location (settings), so everything works without location permission (D6).
 */
import 'server-only';
import type { LatLng } from '@barber/core';
import { cookies } from 'next/headers';
import { settings } from './settings';

export const LOCATION_COOKIE = 'sc_loc';
/** The area name for that position ("Kakadeo|Kanpur, Uttar Pradesh"), looked up once by the browser when it locates. */
export const PLACE_COOKIE = 'sc_place';

/** `area` bold, `detail` under it (Zomato / Swiggy style); `label` = both on one line. */
/** `named` = we know the area's name (false: a position without one yet, the browser fills it in). */
export type Origin = LatLng & {
  label: string;
  area: string;
  detail: string;
  precise: boolean;
  named: boolean;
};

const clean = (x: string | undefined) =>
  (x ?? '')
    .replace(/[^\p{L}\p{N}\p{Zs}.,'()&/-]/gu, '') // letters, digits, spaces and address punctuation only
    .trim()
    .slice(0, 60);
export function parsePlace(raw: string | undefined): { area: string; detail: string } | null {
  if (!raw) return null;
  let text: string;
  try {
    text = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const [area, detail] = text.split('|').map(clean);
  return area ? { area, detail: detail ?? '' } : null;
}

export function parseLocation(raw: string | undefined): LatLng | null {
  const m = raw?.match(/^(-?\d{1,2}\.\d{1,6}),(-?\d{1,3}\.\d{1,6})$/);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export async function origin(): Promise<Origin> {
  const jar = await cookies();
  const at = parseLocation(jar.get(LOCATION_COOKIE)?.value);
  const d = settings.defaultLocation;
  if (!at)
    return {
      lat: d.lat,
      lng: d.lng,
      label: d.label,
      area: d.area,
      detail: d.detail,
      precise: false,
      named: true,
    };
  const found = parsePlace(jar.get(PLACE_COOKIE)?.value);
  const place = found ?? { area: 'Current location', detail: '' };
  const label = [place.area, place.detail].filter(Boolean).join(', ');
  return { ...at, ...place, label, precise: true, named: found !== null };
}
