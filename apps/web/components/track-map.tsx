'use client';
/**
 * Full-screen map behind the live booking (opened from the Home booking card). Our look, not Google's:
 * the base style comes from the Map ID (docs/map-style-light.json + -dark.json, imported in Google Cloud; the map follows the phone's light/dark setting), and everything on top is
 * drawn here: the road route (traffic-aware, from the server) with a moving flow, "you", and the salon as a
 * photo pin. Colours are read from the design tokens at runtime, so this file holds no raw colours.
 * No key / no route: a quiet plan with a dashed straight line, so the screen still works.
 */
import type { LatLng, RouteTone, TrafficSpan } from '@barber/core';
import { useEffect, useRef, useState } from 'react';
import { KEY, MAP_ID, SPEED_TOKEN, loadMaps, token } from '@/components/nearby-map';

type Pad = { top: number; bottom: number; left: number; right: number };
type GLine = { set(key: string, value: unknown): void };
type GLib = {
  importLibrary(n: 'maps'): Promise<{
    Map: new (el: HTMLElement, o: object) => { fitBounds(b: object, pad?: Pad | number): void };
    Polyline: new (o: object) => GLine;
  }>;
  importLibrary(n: 'marker'): Promise<{ AdvancedMarkerElement: new (o: object) => object }>;
  LatLngBounds: new () => { extend(p: LatLng): void };
};

/** Glow colour = the customer's situation (core routeTone); road colour = traffic (SPEED_TOKEN). */
const GLOW_TOKEN = {
  ok: '--color-live',
  soon: '--color-map-slow',
  late: '--color-map-jam',
  here: '--color-live',
} as const;
// full class strings so Tailwind keeps them
const YOU = {
  ok: ['bg-primary/40', 'bg-primary'],
  soon: ['bg-warn/40', 'bg-warn'],
  late: ['bg-late/40', 'bg-late'],
  here: ['bg-primary/40', 'bg-primary'],
} as const;

export function TrackMap({
  origin,
  shop,
  path,
  traffic,
  alternatives = [],
  badge = null,
  tone,
  pad,
}: {
  origin: LatLng;
  shop: LatLng & { name: string; photo: string | null };
  /** Decoded road route, or null (no key / no route): then a dashed straight line. */
  path: LatLng[] | null;
  /** Live speed readings along `path` (each stretch coloured by traffic). */
  traffic: TrafficSpan[];
  /** The slower roads Google also found: drawn faint and grey under the chosen (fastest) one. */
  alternatives?: LatLng[][];
  /** Road minutes, shown as a small dark "5 MIN" tag sitting on the route (Uber's pattern). */
  badge?: number | null;
  /** The customer's situation, shown as the route's glow and the "you" dot (core routeTone). `here` = no route. */
  tone: RouteTone;
  /** Room taken by the widgets (top) and the sheet (bottom), so the route is never hidden under them. */
  pad: Pad;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const signature = JSON.stringify([
    origin,
    shop,
    path?.length,
    path?.[0],
    traffic,
    alternatives.length,
    tone,
    pad,
  ]);

  useEffect(() => {
    if (!KEY || !ref.current) return;
    const el = ref.current;
    let cancelled = false;
    let raf = 0;
    (async () => {
      const maps = (await loadMaps(KEY)) as unknown as GLib;
      const [{ Map, Polyline }, { AdvancedMarkerElement }] = await Promise.all([
        maps.importLibrary('maps'),
        maps.importLibrary('marker'),
      ]);
      if (cancelled) return;
      const map = new Map(el, {
        center: shop,
        zoom: 15,
        mapId: MAP_ID,
        colorScheme: 'FOLLOW_SYSTEM', // light / dark style of the Map ID, set once at creation
        // image tiles: the WebGL (vector) renderer takes 20-40 s to draw on phones/PCs without GPU acceleration;
        // raster keeps the Map ID's cloud style and advanced markers, we don't need tilt or rotation
        renderingType: 'RASTER',
        disableDefaultUI: true,
        clickableIcons: false,
        keyboardShortcuts: false,
        gestureHandling: 'greedy',
      });
      const line = path ?? [origin, shop];
      // the casing matches the map's paper: white on the light style, board slate on the dark one
      const dark = matchMedia('(prefers-color-scheme: dark)').matches;
      const [live, surface, glow] = [
        '--color-live',
        dark ? '--color-board' : '--color-surface',
        GLOW_TOKEN[tone],
      ].map(token);
      const route = tone !== 'here'; // checked in: the trip is over, only the pins stay

      if (route) {
        // the slower roads, faint, so the chosen one reads as "the fast way"
        for (const alt of alternatives)
          new Polyline({
            map,
            path: alt,
            strokeColor: token('--color-text-muted'),
            strokeOpacity: 0.35,
            strokeWeight: 5,
            zIndex: 0,
          });
        // status glow → white casing → road coloured by traffic → moving flow
        new Polyline({
          map,
          path: line,
          strokeColor: glow,
          strokeOpacity: 0.45,
          strokeWeight: 18,
          zIndex: 1,
        });
        new Polyline({
          map,
          path: line,
          strokeColor: surface,
          strokeOpacity: 1,
          strokeWeight: 10,
          zIndex: 2,
        });
        if (path)
          for (const t of traffic.length
            ? traffic
            : [{ from: 0, to: path.length - 1, speed: 'normal' as const }])
            new Polyline({
              map,
              path: path.slice(t.from, t.to + 1),
              strokeColor: token(SPEED_TOKEN[t.speed]),
              strokeOpacity: 1,
              strokeWeight: 6,
              zIndex: 3,
            });
        else
          new Polyline({
            map,
            path: line,
            geodesic: true,
            strokeOpacity: 0,
            zIndex: 3,
            icons: [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: 1,
                  strokeColor: token('--color-primary'),
                  scale: 4,
                },
                offset: '0',
                repeat: '16px',
              },
            ],
          });
      }
      const dot = { path: 0 /* CIRCLE */, scale: 2.5, fillColor: live, fillOpacity: 1, strokeOpacity: 0 };
      const flow = route
        ? new Polyline({
            map,
            path: line,
            strokeOpacity: 0,
            zIndex: 4,
            icons: [{ icon: dot, offset: '0%', repeat: '48px' }],
          })
        : null;
      if (flow && path && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const t0 = performance.now();
        const step = (t: number) => {
          flow.set('icons', [
            { icon: dot, offset: `${(((t - t0) / 60) % 48).toFixed(1)}px`, repeat: '48px' },
          ]);
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }

      const you = document.createElement('span');
      you.className = 'relative flex size-5 items-center justify-center';
      const [halo, core] = YOU[tone];
      you.innerHTML = `<span class="absolute inline-flex size-full animate-ping rounded-full ${halo} motion-reduce:animate-none"></span><span class="relative size-3.5 rounded-full ${core} ring-4 ring-surface shadow-float"></span>`;
      new AdvancedMarkerElement({ map, position: origin, content: you, title: 'You' });

      const pin = document.createElement('span');
      pin.className = 'flex flex-col items-center';
      const head = document.createElement('span');
      head.className =
        'flex items-center gap-1.5 rounded-full bg-board py-1 pr-3 pl-1 text-[11px] font-bold text-on-board shadow-float';
      if (shop.photo) {
        const img = document.createElement('img');
        img.src = shop.photo;
        img.alt = '';
        img.className = 'size-7 rounded-full object-cover ring-2 ring-board-accent';
        head.append(img);
      }
      head.append(shop.name);
      const tail = document.createElement('span');
      tail.className = 'size-2.5 -translate-y-1 rotate-45 bg-board';
      pin.append(head, tail);
      new AdvancedMarkerElement({ map, position: shop, content: pin, title: shop.name, zIndex: 5 });

      if (route && path && badge !== null) {
        const tag = document.createElement('span');
        tag.className =
          'flex flex-col items-center rounded-md bg-board px-2 py-1 font-label leading-none text-on-board shadow-float animate-pop';
        const n = document.createElement('b');
        n.className = 'text-base';
        n.textContent = String(badge);
        const unit = document.createElement('span');
        unit.className = 'text-[9px] tracking-widest';
        unit.textContent = 'MIN';
        tag.append(n, unit);
        new AdvancedMarkerElement({
          map,
          position: path[Math.floor(path.length / 2)],
          content: tag,
          zIndex: 4,
        });
      }

      const bounds = new maps.LatLngBounds();
      for (const p of [origin, shop, ...(path ?? [])]) bounds.extend(p);
      // laptops: the panel sits beside the map (not over it), so an even margin is enough
      map.fitBounds(bounds, matchMedia('(min-width: 1024px)').matches ? 72 : pad);
      setReady(true);
    })().catch((e: unknown) => {
      console.error('[TrackMap]', e);
      if (!cancelled) setReady(false);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` captures the inputs by value
  }, [signature]);

  return (
    // ends at the top of the bottom panel (SheetGap), so Google's logo and credit stay visible
    <div
      className="absolute inset-x-0 top-0 bottom-[var(--sheet-h,0px)] bg-map-land lg:bottom-0 lg:left-[26rem]"
      aria-hidden
    >
      {!ready && <Plan />}
      <div ref={ref} className="absolute inset-0" />
    </div>
  );
}

/** Key-free stand-in: the map's paper with a faint street grid. */
function Plan() {
  return (
    <svg className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <pattern id="track-grid" width="44" height="44" patternUnits="userSpaceOnUse">
          <path d="M44 0H0V44" className="fill-none stroke-map-road" strokeWidth="6" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#track-grid)" />
    </svg>
  );
}
