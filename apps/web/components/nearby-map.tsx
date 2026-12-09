'use client';

import { haversineKm, type LatLng, type RouteLine } from '@barber/core';
import { cn } from '@barber/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { copy } from '@/lib/copy';
import { sendPinHot } from '@/lib/pins';

/** best = the top pick; soon / later / none follow core pinState (C1b: mint, amber, grey). */
/** `google` = a salon Google lists that isn't on SalonChalo (directions only). */
export type PinTone = 'best' | 'soon' | 'later' | 'none' | 'google';
export type MapPin = { id: string; name: string; at: LatLng; time: string; href: string; tone: PinTone };

export const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
// A map ID is required for custom HTML markers; style it in Google Cloud with POIs off (architecture: clickableIcons false).
export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

const CHIP: Record<PinTone, string> = {
  best: 'bg-primary text-on-primary shadow-glow',
  soon: 'bg-live text-on-live',
  later: 'bg-warn-bg text-warn',
  none: 'bg-surface-high text-text-muted',
  google: 'bg-surface text-text-muted ring-1 ring-surface-high',
};
const chipClass = (tone: PinTone, selected: boolean) =>
  cn(
    'rounded-pill px-2.5 py-1 font-label text-[11px] font-bold whitespace-nowrap tabular-nums shadow-card',
    CHIP[selected ? 'best' : tone],
  );
const short = (name: string) => (name.length > 16 ? `${name.slice(0, 15)}…` : name);
const chipText = (p: MapPin, selected: boolean) =>
  p.tone === 'google'
    ? selected
      ? p.name
      : short(p.name)
    : p.tone === 'best' || selected
      ? `${p.name} · ${p.time}`
      : p.time;
/** A Google-only salon unpicked: just a dot, so 20 of them don't bury the map (name on tap or close zoom). */
const DOT = 'block size-3 rounded-pill bg-text-muted ring-2 ring-surface shadow-card';
/** Reads a design token at runtime (map layers take colours, not classes). */
export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** Road colour = live traffic (shared with the booking map). */
export const SPEED_TOKEN = {
  normal: '--color-primary',
  slow: '--color-map-slow',
  jam: '--color-map-jam',
} as const;

/** Pins and list rows know each other by salon id (lib/pins.ts, components/pin-link.tsx). */
const hot = (id: string | null, picked = false) => sendPinHot({ id, picked });
const LIFT =
  'transition-[translate,scale] duration-200 ease-[var(--ease-spring)] data-[lift]:-translate-y-2 data-[lift]:scale-110 motion-reduce:transition-none';
/** Space the floating panels cover (desktop full-bleed map), so framing keeps pins in the open part. */
export type Inset = { top: number; right: number; bottom: number; left: number };
/** "~10 min" ring around you: radius in km and its tag. */
export type Reach = { km: number; label: string };
const pad = (inset: Inset | undefined, n: number) =>
  inset ? { top: inset.top + n, right: inset.right + n, bottom: inset.bottom + n, left: inset.left + n } : n;

/** The map's bottom edge fading into the page (soft hand-off to the card below). */
const FADE = 'pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-bg';
const asDot = (p: MapPin, selected: boolean) => p.tone === 'google' && !selected;
const pinLabel = (p: MapPin) => (p.tone === 'google' ? `${p.name}, ${p.time}` : copy.map.pin(p.name, p.time));

/**
 * Map of nearby shops and when a chair frees up. Home shows it once a service is picked (M0-J); the Maps tab
 * (C1b) shows it large, with `onPick` selecting a shop instead of navigating.
 * Always renders a key-free plan (real coordinates, distance rings, no streets) so it works offline and in dev;
 * with a Google Maps key it upgrades to a street map with the same pins.
 */
export function NearbyMap({
  origin,
  pins,
  label,
  size = 'card',
  selectedId,
  onPick,
  route = null,
  inset,
  reach = null,
}: {
  origin: LatLng;
  pins: MapPin[];
  label: string;
  inset?: Inset;
  reach?: Reach | null;
  /** card = small in a card; tall = most of a phone screen; fill = the parent's height (desktop side column). */
  size?: 'card' | 'tall' | 'fill';
  selectedId?: string;
  onPick?: (id: string) => void;
  /** Road route to the picked salon, drawn traffic-coloured (Maps tab). */
  route?: RouteLine | null;
}) {
  const fill = size === 'fill'; // full-bleed: no fade into the page, panels float on it instead
  const { ref, ready } = useGoogleMap(origin, pins, selectedId, onPick, route, { inset, reach, fade: !fill });
  const tall = size !== 'card';
  return (
    <figure
      className={cn(
        'relative m-0 overflow-hidden',
        !tall && 'glass rounded-card',
        size === 'fill' && 'h-full',
      )}
      aria-label={label}
    >
      <div className={cn('relative', size === 'fill' ? 'h-full' : tall ? 'h-[56dvh] min-h-96' : 'h-56')}>
        <Plan
          origin={origin}
          pins={pins}
          hidden={ready}
          h={tall ? 130 : 62}
          selectedId={selectedId}
          onPick={onPick}
        />
        <div ref={ref} className={cn('group/map absolute inset-0', ready ? 'opacity-100' : 'opacity-0')} />
        {!ready && !fill && <div aria-hidden className={cn(FADE, 'z-30')} />}
      </div>
      {!tall && (
        <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-text-muted">
          <span>{label}</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-pill bg-primary" />
            {copy.map.you}
          </span>
        </figcaption>
      )}
    </figure>
  );
}

/* ------------------------------------------------------------------ key-free plan */

const W = 100;
const KM_PER_DEG_LAT = 110.57;
const PAD_TOP = 13; // room for a pin chip above the top-most shop

function project(origin: LatLng, pins: MapPin[], H: number) {
  const cy = H / 2 + 5; // "you" sits a little below centre for the same reason
  const kmPerDegLng = 111.32 * Math.cos((origin.lat * Math.PI) / 180);
  const km = (p: LatLng) => ({
    x: (p.lng - origin.lng) * kmPerDegLng,
    y: (origin.lat - p.lat) * KM_PER_DEG_LAT,
  });
  const spots = pins.map((p) => km(p.at));
  const reachX = Math.max(0.5, ...spots.map((s) => Math.abs(s.x)));
  const reachY = Math.max(0.5, ...spots.map((s) => Math.abs(s.y)));
  const unitsPerKm = Math.min((W / 2 - 14) / reachX, (H / 2 - PAD_TOP) / reachY);
  return {
    cy,
    unitsPerKm,
    at: spots.map((s) => ({ left: (W / 2 + s.x * unitsPerKm) / W, top: (cy + s.y * unitsPerKm) / H })),
  };
}

function Plan({
  origin,
  pins,
  hidden,
  h: H,
  selectedId,
  onPick,
}: {
  origin: LatLng;
  pins: MapPin[];
  hidden: boolean;
  h: number;
  selectedId?: string;
  onPick?: (id: string) => void;
}) {
  const { cy, unitsPerKm, at } = project(origin, pins, H);
  const rings = [1, 2].filter((r) => r * unitsPerKm < W / 2);
  return (
    <div
      className={cn('absolute inset-0 bg-map-land', hidden && 'invisible')}
      aria-hidden={hidden || undefined}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <pattern id={`plan-grid-${H}`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M8 0H0V8" className="fill-none stroke-map-road" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill={`url(#plan-grid-${H})`} />
        {rings.map((r) => (
          <g key={r}>
            <circle
              cx={W / 2}
              cy={cy}
              r={r * unitsPerKm}
              className="fill-none stroke-map-ring"
              strokeWidth="0.35"
              strokeDasharray="1.2 1"
            />
            <text
              x={W / 2 + r * unitsPerKm * 0.71 + 0.8}
              y={cy + r * unitsPerKm * 0.71 + 2.6}
              className="fill-text-muted"
              fontSize="2.6"
            >
              {r} km
            </text>
          </g>
        ))}
      </svg>
      <span
        className="absolute z-20 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill bg-primary/20"
        style={{ left: '50%', top: `${(cy / H) * 100}%` }}
      >
        <span className="absolute size-10 animate-ping rounded-pill bg-primary/20 motion-reduce:animate-none" />
        <span className="size-3 rounded-pill bg-primary ring-2 ring-surface" />
      </span>
      {pins.map((p, i) => {
        const selected = p.id === selectedId;
        const body = asDot(p, selected) ? (
          <span className={cn(DOT, 'm-1.5')} />
        ) : (
          <>
            <span className={chipClass(p.tone, selected)}>{chipText(p, selected)}</span>
            <span
              className={cn('h-2 w-0.5', selected || p.tone === 'best' ? 'bg-primary' : 'bg-text-muted')}
            />
          </>
        );
        const cls = cn(
          'absolute flex -translate-x-1/2 -translate-y-full flex-col items-center',
          selected || p.tone === 'best' ? 'z-10' : 'z-0',
        );
        const style = { left: `${at[i]!.left * 100}%`, top: `${at[i]!.top * 100}%` };
        return onPick ? (
          <button
            key={p.id}
            type="button"
            aria-pressed={selected}
            aria-label={pinLabel(p)}
            onClick={() => {
              onPick(p.id);
              hot(p.id, true);
            }}
            onPointerEnter={() => hot(p.id)}
            onPointerLeave={() => hot(null)}
            className={cls}
            style={style}
          >
            <span data-pin-node={p.id} className={cn('flex flex-col items-center', LIFT)}>
              {body}
            </span>
          </button>
        ) : (
          <Link key={p.id} href={p.href} aria-label={pinLabel(p)} className={cls} style={style}>
            <span data-pin-node={p.id} className={cn('flex flex-col items-center', LIFT)}>
              {body}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Google Maps upgrade (only with a key) */

type GBounds = { extend(p: LatLng): void };
type GListener = { remove(): void };
type GMap = {
  fitBounds(b: GBounds, padding?: number | Inset): void;
  getZoom(): number | undefined;
  setZoom(z: number): void;
  addListener(event: string, fn: () => void): GListener;
  setOptions(o: object): void;
};
type GMarker = { map: GMap | null };
type GLine = { setMap(m: GMap | null): void };
type GMaps = {
  importLibrary(name: 'maps'): Promise<{
    Map: new (el: HTMLElement, opts: object) => GMap;
    Polyline: new (opts: object) => GLine;
    Circle: new (opts: object) => GLine;
  }>;
  importLibrary(name: 'marker'): Promise<{ AdvancedMarkerElement: new (opts: object) => GMarker }>;
  LatLngBounds: new () => GBounds;
  ControlPosition: Record<'RIGHT_CENTER' | 'RIGHT_BOTTOM', number>;
};
type GoogleWindow = Window & { google?: { maps: GMaps }; __salonchaloMaps?: () => void };
type Live = {
  map: GMap;
  maps: GMaps;
  Marker: new (opts: object) => GMarker;
  Line: new (opts: object) => GLine;
  Circle: new (opts: object) => GLine;
};

const FIT_NEAREST = 6; // the view opens on you + the 6 nearest salons, so streets and pins have room
const MAX_FIT_ZOOM = 17; // ...but never closer than street level
const LABEL_ZOOM = 17; // Google salons' names appear from this zoom on

let loading: Promise<GMaps> | null = null;
/** Loads the Maps JS API once per page (shared by NearbyMap and TrackMap). */
export function loadMaps(key: string): Promise<GMaps> {
  const w = window as GoogleWindow;
  if (w.google?.maps) return Promise.resolve(w.google.maps);
  loading ??= new Promise<GMaps>((resolve, reject) => {
    w.__salonchaloMaps = () => resolve(w.google!.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__salonchaloMaps`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error('Google Maps failed to load'));
    };
    document.head.append(s);
  });
  return loading;
}

/**
 * Same fade on the Google map, placed INSIDE its container at z 1: above the tiles and pins (z 0), below Google's
 * logo and data credit (z 1000000+), which their terms say must stay fully visible.
 */
function addFade(el: HTMLElement) {
  const gm = el.querySelector('.gm-style');
  if (!gm || gm.querySelector('[data-fade]')) return;
  const fade = document.createElement('div');
  fade.dataset.fade = '';
  fade.className = cn(FADE, 'z-[1]');
  gm.append(fade);
}

/** The road to the picked salon: white casing, then each stretch coloured by traffic; framed with you. */
function drawRoute({ map, maps, Line }: Live, origin: LatLng, route: RouteLine, inset?: Inset): GLine[] {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const casing = token(dark ? '--color-board' : '--color-surface');
  const spans = route.traffic.length
    ? route.traffic
    : [{ from: 0, to: route.path.length - 1, speed: 'normal' as const }];
  const lines = [
    new Line({ map, path: route.path, strokeColor: casing, strokeOpacity: 1, strokeWeight: 9, zIndex: 1 }),
    ...spans.map(
      (t) =>
        new Line({
          map,
          path: route.path.slice(t.from, t.to + 1),
          strokeColor: token(SPEED_TOKEN[t.speed]),
          strokeOpacity: 1,
          strokeWeight: 5,
          zIndex: 2,
        }),
    ),
  ];
  const bounds = new maps.LatLngBounds();
  bounds.extend(origin);
  for (const p of route.path) bounds.extend(p);
  map.fitBounds(bounds, pad(inset, 64));
  const once = map.addListener('idle', () => {
    once.remove();
    if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
  });
  return lines;
}

/** Takes a line off the map. */
function hide(l: GLine) {
  l.setMap(null);
}

/** Takes a marker off the map (Google's API: set its map to null). */
function detach(m: GMarker) {
  m.map = null;
}

/** One pin's marker content: a time chip for our salons, a dot (name when zoomed in) for Google-only ones. */
function pinNode(p: MapPin, selected: boolean, onTap: () => void): HTMLElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.pinNode = p.id;
  b.setAttribute('aria-label', pinLabel(p));
  b.addEventListener('click', () => {
    onTap();
    hot(p.id, true);
  });
  b.addEventListener('pointerenter', () => hot(p.id));
  b.addEventListener('pointerleave', () => hot(null));
  if (!asDot(p, selected)) {
    b.className = cn(chipClass(p.tone, selected), LIFT);
    b.textContent = chipText(p, selected);
    return b;
  }
  b.className = cn('flex flex-col items-center gap-1 p-1.5', LIFT); // padding = a 24 px tap target around the dot
  const name = document.createElement('span');
  name.className = cn(chipClass('google', false), 'hidden group-data-[labels=on]/map:block');
  name.textContent = short(p.name);
  const dot = document.createElement('span');
  dot.className = DOT;
  b.append(name, dot);
  return b;
}

/** Frame you + the nearest salons (always including the best bookable one), capped at street level. */
function fit({ map, maps }: Live, origin: LatLng, pins: MapPin[], inset?: Inset) {
  if (!pins.length) return; // no salons: stay centred on you
  const away = (p: MapPin) => haversineKm(origin, p.at);
  const focus = [...pins].sort((a, b) => away(a) - away(b)).slice(0, FIT_NEAREST);
  const best = pins.find((p) => p.tone === 'best');
  if (best && !focus.includes(best)) focus.push(best);
  const bounds = new maps.LatLngBounds();
  bounds.extend(origin);
  for (const p of focus) bounds.extend(p.at);
  map.fitBounds(bounds, pad(inset, 56));
  const once = map.addListener('idle', () => {
    once.remove();
    if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
  });
}

/** The "~10 min" ring: a soft mint disc around you and its tag on the top edge (Citymapper-style reach). */
function drawReach({ map, Marker, Circle }: Live, origin: LatLng, reach: Reach): () => void {
  const ring = new Circle({
    map,
    center: origin,
    radius: reach.km * 1000,
    clickable: false,
    strokeColor: token('--color-primary'),
    strokeOpacity: 0.35,
    strokeWeight: 1.5,
    fillColor: token('--color-live'),
    fillOpacity: 0.1,
    zIndex: 0,
  });
  const tag = document.createElement('span');
  tag.className =
    'block rounded-pill bg-surface px-2 py-0.5 font-label text-[10px] font-bold tracking-wide text-primary shadow-card ring-1 ring-primary/20';
  tag.textContent = reach.label;
  // the tag sits on the east edge: the opening view is wider than tall, so the top edge is often off screen
  const east = {
    lat: origin.lat,
    lng: origin.lng + reach.km / (111.32 * Math.cos((origin.lat * Math.PI) / 180)),
  };
  const marker = new Marker({ map, position: east, content: tag, zIndex: 0 });
  return () => {
    hide(ring);
    detach(marker);
  };
}

function useGoogleMap(
  origin: LatLng,
  pins: MapPin[],
  selectedId: string | undefined,
  onPick: ((id: string) => void) | undefined,
  route: RouteLine | null,
  look: { inset?: Inset; reach: Reach | null; fade: boolean },
) {
  const { inset, reach, fade } = look;
  const clearReach = useRef<() => void>(() => {});
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [version, setVersion] = useState(0); // bumps when a (new) map is ready
  const [drawn, setDrawn] = useState(0); // bumps when its first tiles are drawn (Google's .gm-style exists)
  const live = useRef<Live | null>(null);
  const markers = useRef<GMarker[]>([]);
  const routeLines = useRef<GLine[]>([]);
  const fitted = useRef('');
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  const here = `${origin.lat},${origin.lng}`;

  // 1. the map: built once per position, so tapping pins never resets your zoom
  useEffect(() => {
    if (!KEY || !ref.current) return;
    let cancelled = false;
    const el = ref.current;
    (async () => {
      const maps = await loadMaps(KEY);
      const [{ Map, Polyline, Circle }, { AdvancedMarkerElement }] = await Promise.all([
        maps.importLibrary('maps'),
        maps.importLibrary('marker'),
      ]);
      if (cancelled) return;
      const map = new Map(el, {
        center: origin,
        zoom: 16,
        mapId: MAP_ID,
        colorScheme: 'FOLLOW_SYSTEM',
        // image tiles: the WebGL (vector) renderer takes 20-40 s to draw on phones/PCs without GPU acceleration;
        // raster keeps the Map ID's cloud style and advanced markers, we don't need tilt or rotation
        renderingType: 'RASTER',
        disableDefaultUI: true,
        zoomControl: true,
        clickableIcons: false,
        gestureHandling: 'cooperative',
      });
      const labels = () => (el.dataset.labels = (map.getZoom() ?? 0) >= LABEL_ZOOM ? 'on' : 'off');
      map.addListener('zoom_changed', labels);
      labels();
      const shown = map.addListener('idle', () => {
        shown.remove();
        setDrawn((d) => d + 1); // tiles are up: the look effect can place the fade now
      });
      const you = document.createElement('span');
      you.className = 'block size-3.5 rounded-pill bg-primary ring-4 ring-surface';
      new AdvancedMarkerElement({ map, position: origin, content: you, title: copy.map.you, zIndex: 4 });
      live.current = { map, maps, Marker: AdvancedMarkerElement, Line: Polyline, Circle };
      routeLines.current = [];
      clearReach.current = () => {};
      markers.current = [];
      fitted.current = '';
      setVersion((v) => v + 1);
    })().catch(() => {
      if (!cancelled) setVersion(0); // keep the key-free plan
    });
    return () => {
      cancelled = true;
      live.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `here` is the origin by value
  }, [here]);

  // 2. the pins: redrawn on every change; the view refits only when the set of salons changes, not on a tap
  const pinKey = JSON.stringify(pins.map((p) => [p.id, p.at, p.time, p.tone]));
  useEffect(() => {
    const g = live.current;
    if (!g) return;
    markers.current.forEach(detach);
    markers.current = pins.map((p) => {
      const selected = p.id === selectedId;
      const tap = () => (pick.current ? pick.current(p.id) : router.push(p.href));
      return new g.Marker({
        map: g.map,
        position: p.at,
        content: pinNode(p, selected, tap),
        title: p.name,
        zIndex: selected ? 3 : p.tone === 'best' ? 2 : p.tone === 'google' ? 0 : 1,
      });
    });
    if (fitted.current !== pinKey) {
      fitted.current = pinKey;
      fit(g, origin, pins, inset);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pinKey` captures pins by value
  }, [version, pinKey, selectedId, router]);

  // 3. the road to the picked salon (when the page passes one)
  const routeKey = route ? JSON.stringify([route.path[0], route.path.at(-1), route.path.length]) : '';
  useEffect(() => {
    const g = live.current;
    if (!g) return;
    routeLines.current.forEach(hide);
    routeLines.current = route ? drawRoute(g, origin, route, inset) : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `routeKey` captures the route by value
  }, [version, routeKey]);

  // 4. the look: fade into the page, or (full-bleed) no fade and zoom buttons up out of the place card's way.
  // Its own effect, since a laptop's first paint is the phone layout (DesktopOnly / useWide) and then flips.
  useEffect(() => {
    const g = live.current;
    const el = ref.current;
    if (!g || !el) return;
    if (fade) addFade(el);
    else el.querySelector('[data-fade]')?.remove();
    const at = g.maps.ControlPosition;
    g.map.setOptions({ zoomControlOptions: { position: fade ? at.RIGHT_BOTTOM : at.RIGHT_CENTER } });
  }, [version, drawn, fade]);

  // 5. the reach ring (desktop full-bleed map)
  const reachKey = reach ? `${reach.km.toFixed(2)}|${reach.label}` : '';
  useEffect(() => {
    const g = live.current;
    if (!g) return;
    clearReach.current();
    clearReach.current = reach ? drawReach(g, origin, reach) : () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `reachKey` captures the ring by value
  }, [version, reachKey]);

  return { ref, ready: version > 0 };
}
