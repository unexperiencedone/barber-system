'use client';

import { cn } from '@barber/ui';
import { ArrowRight, Bike, Clock, CornerUpRight, MapPinOff, Star } from 'lucide-react';
import Link from 'next/link';
import type { RouteLine } from '@barber/core';
import { useEffect, useState } from 'react';
import { onPin, PIN_PICK } from '@/lib/pins';
import { routeToSalon } from '@/app/(customer)/map/actions';
import { useWide } from '@/components/desktop-only';
import { directionsUrl } from '@/components/kit';
import { NearbyMap, type Inset, type MapPin, type PinTone, type Reach } from '@/components/nearby-map';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { km } from '@/lib/format';

export type MapShop = MapPin & {
  distance: string; // "600 m"
  rating: number | null;
  photos: readonly string[];
  price: string | null; // "Haircut ₹150"
  /** Google Maps link for a salon that isn't on SalonChalo (tone `google`); null for our shops. */
  external: string | null;
  address: string | null;
};

const DOT: Record<PinTone, string> = {
  best: 'bg-primary',
  soon: 'bg-primary',
  later: 'bg-warn',
  none: 'bg-text-muted',
  google: 'bg-surface-high',
};
const CHIP: Record<PinTone, string> = {
  best: 'bg-live text-on-live',
  soon: 'bg-live text-on-live',
  later: 'bg-warn-bg text-warn',
  none: 'bg-surface-high text-text-muted',
  google: 'bg-surface-high text-text-muted',
};

/** C1b: large map, a floating card for the picked salon, and the rest as a live list. */
export function MapExplorer({
  origin,
  shops,
  label,
  initial,
  layout = 'page',
  inset,
  reach,
}: {
  origin: { lat: number; lng: number };
  shops: MapShop[];
  label: string;
  /** Salon to open on (e.g. tapped on Home); otherwise our best bookable one. */
  initial?: string;
  /**
   * page = phone map view (map, card, list); side = the desktop full-bleed map (map filling its parent, card at the
   * bottom right); auto = page on phones, side on laptops (the Map view, M0-T), one map either way.
   */
  layout?: 'page' | 'side' | 'auto';
  /** side: what the floating panels cover, and the "~10 min" ring (desktop full-bleed Home, M0-S). */
  inset?: Inset;
  reach?: Reach | null;
}) {
  const wide = useWide();
  const side = layout === 'side' || (layout === 'auto' && wide);
  // our bookable shops first; a Google-only salon is picked only when we have none nearby
  const [picked, setPicked] = useState(
    shops.find((s) => s.id === initial)?.id ??
      shops.find((s) => s.tone !== 'none' && s.tone !== 'google')?.id ??
      shops.find((s) => s.tone !== 'google')?.id ??
      shops[0]?.id,
  );
  // a list opened a salon (Fastest + nearest card on laptops): pick it here too
  const ids = shops.map((s) => s.id).join('|');
  useEffect(
    () => onPin<{ id: string }>(PIN_PICK, ({ id }) => ids.split('|').includes(id) && setPicked(id)),
    [ids],
  );
  const fromGoogle = shops.some((s) => s.tone === 'google');
  const shop = shops.find((s) => s.id === picked);
  // your road to the picked salon, drawn on the map (kept per salon id, so a late answer never shows on another)
  const [road, setRoad] = useState<{ id: string; line: RouteLine } | null>(null);
  const target = shop ? { id: shop.id, lat: shop.at.lat, lng: shop.at.lng } : null;
  const targetKey = target ? `${target.id}@${target.lat},${target.lng}` : '';
  const line = road && road.id === picked ? road.line : null;
  useEffect(() => {
    if (!target) return;
    let live = true;
    routeToSalon(target.id, { lat: target.lat, lng: target.lng })
      .then((line) => live && line && setRoad({ id: target.id, line }))
      .catch(() => {}); // no route: the pins still show
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `targetKey` is the target by value
  }, [targetKey]);
  return (
    <div className={cn(side && 'relative h-full')}>
      <NearbyMap
        origin={origin}
        pins={shops}
        label={label}
        size={side ? 'fill' : 'tall'}
        selectedId={picked}
        onPick={setPicked}
        route={line}
        inset={inset}
        reach={reach}
      />
      <div className={cn(side && 'absolute right-4 bottom-4 z-10 w-[23rem] [&>*]:mx-0 [&>*]:mt-0')}>
        {shop?.tone === 'google' ? (
          <GoogleCard shop={shop} route={line} />
        ) : shop ? (
          <article
            aria-live="polite"
            className="glass relative z-10 mx-4 mt-3 space-y-3 rounded-card bg-surface/95 p-4 shadow-float"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-3">
                <ShopPhoto photos={shop.photos} alt="" sizes="48px" className="size-12 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold">{shop.name}</p>
                  <p className="flex items-center gap-2 text-xs text-text-muted">
                    <span className="font-medium">{shop.distance}</span>
                    {shop.rating !== null && (
                      <>
                        <span aria-hidden className="size-1 rounded-pill bg-border" />
                        <span className="flex items-center gap-0.5 font-semibold text-warn">
                          <Star aria-hidden className="size-3.5 fill-warn" /> {shop.rating}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <a
                href={directionsUrl(shop.at)}
                target="_blank"
                rel="noreferrer"
                aria-label={copy.shop.directions}
                className="flex size-tap shrink-0 items-center justify-center rounded-pill bg-surface-high"
              >
                <CornerUpRight aria-hidden className="size-5" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'flex items-center gap-1 rounded-sm px-2 py-1 font-label text-[11px] font-bold',
                  CHIP[shop.tone],
                )}
              >
                <Clock aria-hidden className="size-3.5" />{' '}
                {shop.tone === 'none' ? copy.map.noSlotToday : copy.map.freeAt(shop.time)}
              </span>
              {shop.price && <span className="truncate text-sm text-text-muted">{shop.price}</span>}
            </div>
            <Link
              href={shop.href}
              className="flex min-h-tap items-center justify-center gap-1.5 rounded-md bg-primary font-bold text-on-primary shadow-glow active:scale-[0.98]"
            >
              {copy.map.openSalon} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </article>
        ) : (
          <p className="relative z-10 mx-4 mt-3 flex items-center gap-2 rounded-card bg-surface p-4 text-sm font-semibold text-text-muted shadow-float">
            <MapPinOff aria-hidden className="size-5" /> {copy.map.noneNear}
          </p>
        )}
      </div>
      {shops.length > 1 && !side && (
        <section className="mx-4 mt-5 space-y-2" aria-labelledby="nearby">
          <div className="flex items-center justify-between">
            <h2 id="nearby" className="text-sm font-bold">
              {copy.map.nearby}
            </h2>
            <span className="font-label text-[11px] font-bold tracking-wide text-primary uppercase">
              {copy.map.liveUpdates}
            </span>
          </div>
          <ul className="space-y-1.5">
            {shops
              .filter((s) => s.id !== picked)
              .map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(s.id)}
                    className="flex min-h-tap w-full items-center justify-between gap-2 rounded-md bg-surface-low px-3 text-left"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span aria-hidden className={cn('size-2 shrink-0 rounded-pill', DOT[s.tone])} />
                      <span className="truncate text-sm font-semibold">{s.name}</span>
                      <span className="shrink-0 text-xs text-text-muted">· {s.distance}</span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 rounded-sm px-2 py-0.5 font-label text-[11px] font-bold',
                        CHIP[s.tone],
                      )}
                    >
                      {s.tone === 'none'
                        ? copy.map.noSlotToday
                        : s.tone === 'google'
                          ? copy.map.notOnApp
                          : s.time}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
          {fromGoogle && <p className="pt-1 text-[11px] text-text-muted">{copy.map.fromGoogle}</p>}
        </section>
      )}
    </div>
  );
}

/** A salon only Google knows: what it is, and your road there drawn on our map. No times, no Book (nothing live). */
function GoogleCard({ shop, route }: { shop: MapShop; route: RouteLine | null }) {
  return (
    <article
      aria-live="polite"
      className="glass relative z-10 mx-4 mt-3 space-y-3 rounded-card bg-surface/95 p-4 shadow-float"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{shop.name}</p>
          <p className="truncate text-xs text-text-muted">
            <span className="font-medium">{shop.distance}</span>
            {shop.address && ` · ${shop.address}`}
          </p>
        </div>
        <a
          href={directionsUrl(shop.at)}
          target="_blank"
          rel="noreferrer"
          aria-label={copy.shop.directions}
          className="flex size-tap shrink-0 items-center justify-center rounded-pill bg-surface-high"
        >
          <CornerUpRight aria-hidden className="size-5" />
        </a>
      </div>
      <p className="space-y-1">
        <span className="inline-flex rounded-sm bg-surface-high px-2 py-1 font-label text-[11px] font-bold text-text-muted">
          {copy.map.notOnApp}
        </span>
        <span className="block text-sm text-text-muted">{copy.map.notOnAppHint}</span>
      </p>
      <p aria-live="polite" className="flex items-center gap-2 rounded-md bg-surface-low px-3 py-2.5 text-sm">
        <Bike aria-hidden className="size-4 shrink-0 text-primary" />
        {route ? (
          <span>
            <b className="tabular-nums">{copy.map.routeLine(route.minutes, km(route.distanceKm))}</b>
            <span className="text-text-muted">
              {' · '}
              {route.usualMinutes !== null ? copy.live.usually(route.usualMinutes) : copy.map.routeHint}
            </span>
          </span>
        ) : (
          <span className="text-text-muted">{copy.map.routeLoading}</span>
        )}
      </p>
    </article>
  );
}
