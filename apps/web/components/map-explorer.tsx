'use client';

import { cn } from '@barber/ui';
import { ArrowRight, Clock, CornerUpRight, ExternalLink, MapPinOff, Star } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { directionsUrl } from '@/components/kit';
import { NearbyMap, type MapPin, type PinTone } from '@/components/nearby-map';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';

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
}: {
  origin: { lat: number; lng: number };
  shops: MapShop[];
  label: string;
}) {
  // our bookable shops first; a Google-only salon is picked only when we have none nearby
  const [picked, setPicked] = useState(
    shops.find((s) => s.tone !== 'none' && s.tone !== 'google')?.id ??
      shops.find((s) => s.tone !== 'google')?.id ??
      shops[0]?.id,
  );
  const fromGoogle = shops.some((s) => s.tone === 'google');
  const shop = shops.find((s) => s.id === picked);
  return (
    <>
      <NearbyMap
        origin={origin}
        pins={shops}
        label={label}
        size="tall"
        selectedId={picked}
        onPick={setPicked}
      />
      {shop?.tone === 'google' ? (
        <GoogleCard shop={shop} />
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
            {copy.book} <ArrowRight aria-hidden className="size-4" />
          </Link>
        </article>
      ) : (
        <p className="relative z-10 mx-4 mt-3 flex items-center gap-2 rounded-card bg-surface p-4 text-sm font-semibold text-text-muted shadow-float">
          <MapPinOff aria-hidden className="size-5" /> {copy.map.noneNear}
        </p>
      )}
      {shops.length > 1 && (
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
    </>
  );
}

/** A salon only Google knows: what it is, how far, and a way there. No times, no Book (nothing live to show). */
function GoogleCard({ shop }: { shop: MapShop }) {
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
      {shop.external && (
        <a
          href={shop.external}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-tap items-center justify-center gap-1.5 rounded-md bg-surface-high font-bold"
        >
          {copy.map.openInGoogle} <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
    </article>
  );
}
