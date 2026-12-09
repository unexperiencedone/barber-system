'use client';
/**
 * Where the salons are ranked from (M0-S). Phones: a bar on Home with what kind of location it is ("Your location" /
 * "Approximate location"), the area in bold and the city, state underneath. Laptops: a pill in the top bar, the
 * area and the city on one line, with "Use my location" while the area is only the default one. Tap = use this phone's position (D6). The browser asks Google once for the area
 * name of that spot (Maps JS Geocoder, browser key) and keeps it in the customer's own cookie next to the position;
 * our server never stores either.
 * Like those apps it also refreshes by itself on open when location is already allowed (no prompt), and fills in
 * a missing area name; when the phone can't give a position it says why instead of doing nothing.
 */
import { areaFromAddress, type AddressPart } from '@barber/core';
import { cn } from '@barber/ui';
import { MapPin } from 'lucide-react';
import { copy } from '@/lib/copy';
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

export type Place = { area: string; detail: string; precise: boolean; named: boolean };

/**
 * `auto` = refresh by itself on open (one instance per screen: Home's bar), `pill` = the laptop top-bar look.
 */
export function LocateButton({
  area,
  detail,
  precise,
  named,
  auto = false,
  pill = false,
}: Place & { auto?: boolean; pill?: boolean }) {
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
    if (!auto || (precise && named)) return;
    let live = true;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => live && p.state === 'granted' && locate(true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [auto, precise, named, locate]);

  const label = `${area}${detail ? `, ${detail}` : ''}. ${precise ? 'Tap to refresh your location' : 'Tap to use your location'}`;
  const name = busy ? copy.place.locating : area;

  if (pill)
    return (
      <span className="relative min-w-0">
        <button
          type="button"
          onClick={() => locate()}
          aria-busy={busy}
          aria-label={label}
          className={cn(
            'flex h-11 max-w-md min-w-0 items-center gap-2 rounded-pill bg-surface-low pl-3 text-left text-sm transition-colors hover:bg-surface-high',
            precise ? 'pr-4' : 'pr-1.5',
          )}
        >
          <MapPin
            aria-hidden
            className={cn('size-4 shrink-0 text-primary', busy && 'animate-pulse')}
            strokeWidth={2.5}
          />
          <span className="shrink-0 font-bold">{name}</span>
          {detail && !busy && <span className="min-w-0 truncate text-text-muted">{detail}</span>}
          {!precise && (
            <span className="flex h-8 shrink-0 items-center rounded-pill bg-surface px-3 font-bold text-primary shadow-card">
              {copy.place.locate}
            </span>
          )}
        </button>
        {problem && (
          <span
            role="alert"
            className="absolute top-full left-0 z-40 mt-2 w-72 rounded-md bg-surface p-3 text-xs font-semibold text-late shadow-card"
          >
            {problem}
          </span>
        )}
      </span>
    );

  return (
    <button
      type="button"
      onClick={() => locate()}
      aria-busy={busy}
      aria-label={label}
      className="flex min-h-tap min-w-0 items-center gap-3 text-left transition-transform active:scale-[0.98]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-ok-bg text-primary">
        <MapPin aria-hidden className={cn('size-5', busy && 'animate-pulse')} strokeWidth={2.5} />
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            'block font-label text-[11px] font-bold tracking-wider uppercase',
            precise ? 'text-text-muted' : 'text-primary',
          )}
        >
          {precise ? copy.place.yours : copy.place.approx}
        </span>
        <span className="block truncate text-lg leading-tight font-extrabold">{name}</span>
        <span
          role={problem ? 'alert' : undefined}
          className={
            problem ? 'block text-xs font-semibold text-late' : 'block truncate text-xs text-text-muted'
          }
        >
          {busy ? copy.place.finding : (problem ?? (detail || 'Tap to refresh'))}
        </span>
      </span>
    </button>
  );
}
