import { HOME } from '@/lib/routes';
import { channels, localParts, openState, type Weekday } from '@barber/core';
import { cn } from '@barber/ui';
import { ChevronDown, Clock, MapPin, Navigation, Star } from 'lucide-react';
import { notFound } from 'next/navigation';
import { PulseDot, StackBar, directionsUrl } from '@/components/kit';
import { LiveRefresh } from '@/components/live-refresh';
import { PhotoSlideshow } from '@/components/photo-slideshow';
import { ShopBooking } from '@/components/shop-booking';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import { isTile, shopDay, travelTo } from '@/lib/data';
import { clock, dayHours, dayName, km } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { DEFAULT_TILE } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';
import { JsonLd, OG, PRIVATE, isSample, salonLd } from '@/lib/seo';
import type { Metadata } from 'next';

const WEEK: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Search (M0-X): "Style Point Salon · SalonChalo", its address in the snippet, its photo in link previews. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ shopSlug: string }>;
}): Promise<Metadata> {
  const { shopSlug } = await params;
  const { data: shop } = await (
    await supabaseServer()
  )
    .from('shops')
    .select('id, name, address, photos')
    .eq('slug', shopSlug)
    .maybeSingle();
  if (!shop) return PRIVATE;
  const path = `/s/${shopSlug}`;
  const description = copy.shop.seo(shop.name, shop.address);
  const images = shop.photos.slice(0, 1).map((url) => ({ url, alt: shop.name }));
  return {
    ...(isSample(shop.id) && PRIVATE), // made-up sample salons stay out of search
    title: shop.name,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG, url: path, title: shop.name, description, ...(images.length > 0 && { images }) },
    twitter: { title: shop.name, description },
  };
}

/**
 * C2 salon page, from the user's sketch (1 Dec 2026): photo slideshow, opening and closing time, rate list, Book.
 * Book (or a service in the rate list) asks which services, then goes to the time step: one booking path.
 * Reached from Home by tapping an open Fastest + nearest card, from the Maps tab, or a shared link.
 */
export default async function Shop({
  params,
  searchParams,
}: {
  params: Promise<{ shopSlug: string }>;
  searchParams: Promise<{ tile?: string }>;
}) {
  const [{ shopSlug }, q] = await Promise.all([params, searchParams]);
  const tile = isTile(q.tile) ? q.tile : DEFAULT_TILE;
  const db = await supabaseServer();
  const { data: shop } = await db.from('shops').select('id').eq('slug', shopSlug).maybeSingle();
  const now = serverNow();
  const day = shop && (await shopDay(db, shop.id, now, tile));
  if (!day) notFound();
  const { info } = day;
  const tz = info.timezone;
  const trip = await travelTo(await getOrigin(), info);
  const hours = openState(info.openHours, now, tz);
  const today = localParts(now, tz).weekday;
  const todayHours = dayHours(info.openHours[today], copy.shop.open24);
  const next = day.slots[0];

  return (
    <main className="mx-auto max-w-md px-4 pb-28 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-10 lg:px-6 lg:pb-12">
      <LiveRefresh channels={[channels.shop(info.id)]} />
      {!isSample(info.id) && <JsonLd data={salonLd(info)} />}
      <div className="lg:col-span-2">
        <StackBar back={HOME} title={copy.shop.title} />
      </div>
      <div className="lg:sticky lg:top-24">
        <PhotoSlideshow photos={info.photos} name={info.name} />
      </div>

      <div className="mt-4 space-y-5 lg:mt-0">
        <section className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl leading-tight font-extrabold">{info.name}</h1>
            {info.rating !== null && (
              <span className="flex shrink-0 items-center gap-1 rounded-pill bg-surface-high px-2.5 py-1 font-label text-sm font-bold">
                <Star aria-hidden className="size-4 fill-warn text-warn" /> {info.rating}
              </span>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-sm tabular-nums">
            {hours.open ? (
              <>
                <PulseDot />
                <span className="font-bold text-ok">{copy.shop.openNow}</span>
                <span className="text-text-muted">
                  ·{' '}
                  {todayHours === copy.shop.open24
                    ? copy.shop.open24
                    : copy.shop.closesAt(clock(hours.closesAt, tz))}
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-text-muted">{copy.shop.closedNow}</span>
                {hours.opensAt !== null && (
                  <span className="text-text-muted">
                    · {copy.shop.opensAt(dayName(hours.opensAt, hours.inDays, tz), clock(hours.opensAt, tz))}
                  </span>
                )}
              </>
            )}
          </p>
          <div className="flex items-center justify-between gap-3">
            <p className="flex min-w-0 items-center gap-1 text-sm text-text-muted">
              <MapPin aria-hidden className="size-4 shrink-0 text-primary" />
              <span className="truncate">{info.address}</span>
            </p>
            <a
              href={directionsUrl(info)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-tap shrink-0 items-center gap-1 text-sm font-bold text-primary"
            >
              <Navigation aria-hidden className="size-4" /> {copy.shop.directions}
            </a>
          </div>
          <p className="text-sm font-semibold tabular-nums">
            {km(trip.distanceKm)} · {copy.shop.away(trip.minutes)}
          </p>
        </section>

        <section
          className="divide-y divide-border rounded-card ring-1 ring-border ring-inset"
          aria-labelledby="hours"
        >
          {hours.open && (
            <p className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-text-muted">{copy.shop.nextChairLabel}</span>
              <span className="font-label font-bold text-primary tabular-nums">
                {next ? clock(next.start, tz) : copy.shop.noChairToday}
              </span>
            </p>
          )}
          <details className="group px-4">
            <summary className="flex min-h-tap cursor-pointer list-none items-center justify-between gap-2 text-sm">
              <span id="hours" className="flex items-center gap-1.5 font-semibold">
                <Clock aria-hidden className="size-4 text-primary" /> {copy.shop.hours}
              </span>
              <span className="flex items-center gap-1 text-text-muted tabular-nums">
                {todayHours ?? copy.shop.closedToday}
                <ChevronDown
                  aria-hidden
                  className="size-4 transition-transform duration-300 group-open:rotate-180"
                />
              </span>
            </summary>
            <dl className="space-y-1.5 pb-3 text-sm">
              {WEEK.map((d) => (
                <div key={d} className={cn('flex justify-between gap-2', d === today && 'font-bold')}>
                  <dt>{copy.shop.week[d]}</dt>
                  <dd className="tabular-nums">
                    {dayHours(info.openHours[d], copy.shop.open24) ?? copy.shop.closed}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </section>

        <ShopBooking
          services={day.state.services}
          initial={day.tileIds ?? []}
          next={`/book/${info.id}?tile=${tile}&step=2`}
        />
      </div>
    </main>
  );
}
