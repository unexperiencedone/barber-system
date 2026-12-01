'use client';
/**
 * Home location header, the way delivery apps show it (Zomato / Swiggy / Blinkit): a pin, the area in bold with ▾,
 * and the city, state underneath. Tap = use this phone's position (D6). The browser asks Google once for the area
 * name of that spot (Maps JS Geocoder, browser key) and keeps it in the customer's own cookie next to the position;
 * our server never stores either.
 * Like those apps it also refreshes by itself on open when location is already allowed (no prompt), and fills in
 * a missing area name; when the phone can't give a position it says why instead of doing nothing.
 */
import { areaFromAddress, type AddressPart } from '@barber/core';
import { ChevronDown, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { KEY, loadMaps } from '@/components/nearby-map';

const LOC = 'sc_loc'; // lib/origin.ts LOCATION_COOKIE; rounded to ~100 m
const PLACE = 'sc_place'; // lib/origin.ts PLACE_COOKIE
const AGE = 1800; // 30 min, then the default area again until the next tap
const round = (x: number) => x.toFixed(3);
const set = (name: string, value: string) =>
  (document.cookie = `${name}=${value}; max-age=${AGE}; path=/; samesite=lax`);

type Geocoder = {
  geocode(r: {
    location: { lat: number; lng: number };
  }): Promise<{ results: { address_components: AddressPart[] }[] }>;
};

/** Area name for a position, or null (no key, Geocoding API off, nothing found). */
async function areaAt(lat: number, lng: number) {
  if (!KEY) return null;
  try {
    const maps = (await loadMaps(KEY)) as unknown as {
      importLibrary(n: 'geocoding'): Promise<{ Geocoder: new () => Geocoder }>;
    };
    const { Geocoder } = await maps.importLibrary('geocoding');
    const { results } = await new Geocoder().geocode({ location: { lat, lng } });
    for (const r of results) {
      const a = areaFromAddress(r.address_components);
      if (a) return a;
    }
  } catch {
    // denied / offline: the header says "Current location"
  }
  return null;
}

const WHY: Record<number, string> = {
  1: 'Location is blocked. Allow it for this site in the browser, then tap again.',
  2: "This device couldn't find where you are. Tap to try again.",
  3: 'Finding you took too long. Tap to try again.',
};

export function LocateButton({
  area,
  detail,
  precise,
  named,
}: {
  area: string;
  detail: string;
  precise: boolean;
  named: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const locate = useCallback(
    (quiet = false) => {
      if (!('geolocation' in navigator)) return setProblem(quiet ? null : WHY[2]!);
      setBusy(true);
      setProblem(null);
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          const [lat, lng] = [round(coords.latitude), round(coords.longitude)];
          set(LOC, `${lat},${lng}`);
          const place = await areaAt(Number(lat), Number(lng));
          set(PLACE, place ? encodeURIComponent(`${place.area}|${place.detail}`) : '');
          setBusy(false);
          router.refresh();
        },
        (e) => {
          setBusy(false);
          if (!quiet) setProblem(WHY[e.code] ?? WHY[2]!);
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
      );
    },
    [router],
  );

  // on open: refresh by itself when location is already allowed and we have no fresh position or no area name
  useEffect(() => {
    if (precise && named) return;
    let live = true;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => live && p.state === 'granted' && locate(true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [precise, named, locate]);

  return (
    <button
      type="button"
      onClick={() => locate()}
      aria-busy={busy}
      aria-label={`${area}${detail ? `, ${detail}` : ''}. ${precise ? 'Tap to refresh your location' : 'Tap to use your location'}`}
      className="flex min-h-tap min-w-0 items-center gap-2 text-left transition-transform active:scale-[0.98]"
    >
      <MapPin aria-hidden className="size-6 shrink-0 fill-primary text-surface" strokeWidth={1.5} />
      <span className="min-w-0">
        <span className="flex items-center gap-1">
          <span className="truncate text-lg leading-tight font-extrabold">{busy ? 'Locating…' : area}</span>
          <ChevronDown aria-hidden className="size-5 shrink-0" strokeWidth={2.5} />
        </span>
        <span
          role={problem ? 'alert' : undefined}
          className={
            problem ? 'block text-xs font-semibold text-late' : 'block truncate text-xs text-text-muted'
          }
        >
          {busy
            ? 'Finding where you are'
            : (problem ?? (detail || (precise ? 'Tap to refresh' : 'Tap to use your location')))}
        </span>
      </span>
    </button>
  );
}
