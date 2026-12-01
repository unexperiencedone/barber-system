/**
 * Salons Google knows about near the customer (Places API (New) Nearby Search), so the Maps tab isn't empty where we
 * have no partner shops yet (user, 1 Dec 2026). They are shown as "not on SalonChalo yet": directions only, never
 * bookable. Only "Pro" fields are asked for (no rating / hours / photos: higher-priced fields), and nothing is stored:
 * Google's terms allow keeping only the place id, so each Maps tab load asks again.
 */
import { haversineKm, type Fetch, type LatLng } from './travel';

export interface GoogleSalon {
  /** Google place id: the only field we may keep. */
  placeId: string;
  name: string;
  at: LatLng;
  address: string | null;
  /** Opens the place in Google Maps (directions, phone, reviews). */
  mapsUrl: string | null;
}

const URL_NEARBY = 'https://places.googleapis.com/v1/places:searchNearby';
const FIELDS =
  'places.id,places.displayName,places.location,places.shortFormattedAddress,places.googleMapsUri';
export const SALON_TYPES = ['barber_shop', 'hair_salon', 'beauty_salon'] as const;

interface PlaceJson {
  id?: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  shortFormattedAddress?: string;
  googleMapsUri?: string;
}

/** Nearest first, at most 20 (Google's cap). No key, an error or nothing found → []. */
export async function fetchNearbySalons(
  o: { apiKey: string | null | undefined; fetch: Fetch },
  at: LatLng,
  radiusM = 3000,
): Promise<GoogleSalon[]> {
  if (!o.apiKey) return [];
  try {
    const res = await o.fetch(URL_NEARBY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': o.apiKey, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({
        includedTypes: SALON_TYPES,
        maxResultCount: 20,
        rankPreference: 'DISTANCE',
        locationRestriction: { circle: { center: { latitude: at.lat, longitude: at.lng }, radius: radiusM } },
      }),
    });
    if (!res.ok) return [];
    const places = ((await res.json()) as { places?: PlaceJson[] }).places ?? [];
    return places.flatMap((p) =>
      p.id && p.displayName?.text && p.location?.latitude != null && p.location.longitude != null
        ? [
            {
              placeId: p.id,
              name: p.displayName.text,
              at: { lat: p.location.latitude, lng: p.location.longitude },
              address: p.shortFormattedAddress ?? null,
              mapsUrl: p.googleMapsUri ?? null,
            },
          ]
        : [],
    );
  } catch {
    return [];
  }
}

/** Drop Google's entry for a salon that is already on SalonChalo (same spot, within `withinM` metres). */
export function withoutPartners(google: GoogleSalon[], partners: LatLng[], withinM = 60): GoogleSalon[] {
  return google.filter((g) => !partners.some((p) => haversineKm(g.at, p) * 1000 <= withinM));
}

/** One part of a Google reverse-geocode result (`address_components`). */
export interface AddressPart {
  long_name: string;
  types: readonly string[];
}

const AREA_TYPES = ['sublocality_level_1', 'sublocality', 'neighborhood', 'sublocality_level_2', 'locality'];

/**
 * "Where am I" the way delivery apps say it (Zomato / Swiggy / Blinkit): a short area name in bold and the city,
 * state under it, e.g. { area: 'Kakadeo', detail: 'Kanpur, Uttar Pradesh' }. Null when Google gave no usable area.
 */
export function areaFromAddress(parts: readonly AddressPart[]): { area: string; detail: string } | null {
  const find = (type: string) => parts.find((x) => x.types.includes(type))?.long_name;
  const areaType = AREA_TYPES.find((t) => find(t));
  if (!areaType) return null;
  const area = find(areaType)!;
  const city = find('locality');
  const state = find('administrative_area_level_1');
  const detail = [city !== area ? city : null, state].filter(Boolean).join(', ');
  return { area, detail };
}
