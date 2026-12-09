import { HOME } from '@/lib/routes';
import { channels, pinState, reachRing } from '@barber/core';
import { ArrowRight, Bike, CornerUpRight, Hourglass, Moon, Scissors, Search, Star } from 'lucide-react';
import Link from 'next/link';
import { AddService } from '@/components/add-service';
import { BookingStrip, DelayChoice, OnMyWay } from '@/components/booking-extras';
import { HomeBar, Label, growPhoto } from '@/components/kit';
import { LiveRefresh } from '@/components/live-refresh';
import { ServiceTiles } from '@/components/service-tiles';
import { ShopPhoto } from '@/components/shop-photo';
import { DesktopOnly } from '@/components/desktop-only';
import { FilterChips, parseFilters, passes } from '@/components/filter-chips';
import { JourneyBar } from '@/components/journey-bar';
import { MapExplorer, type MapShop } from '@/components/map-explorer';
import { PinLink } from '@/components/pin-link';
import { ViewSwitch } from '@/components/view-switch';
import { Wallet, type WalletCard } from '@/components/wallet';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import {
  isTile,
  liveBooking,
  me,
  nearby,
  onWaySent,
  otherSalons,
  previousBookings,
  tileFor,
} from '@/lib/data';
import { clock, dayName, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';
import { OG, describe, tagline } from '@/lib/seo';
import { settings } from '@/lib/settings';
import type { Metadata } from 'next';

const OTHERS_SHOWN = 8; // the rest are one tap away on the Maps tab
/** Desktop full-bleed map (M0-S): what the floating list panel (and the journey bar, when booked) cover, in px. */
const PANEL_INSET = { top: 24, right: 24, bottom: 24, left: 576 }; // panel 33rem + its 1rem margins + room
const BOOKED_INSET = { ...PANEL_INSET, top: 280 };
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/**
 * C1 Home, from the user's sketch (1 Dec 2026):
 *   no booking → location | account · search · service circles · Previous bookings (wallet) · Fastest + nearest (wallet)
 *   booked     → location | account · search · booking card (tap = full-screen map) · Add service / I'm on my way /
 *                delay question, each OUTSIDE the card · Previous bookings · Fastest + nearest
 * Fastest + nearest = core rankNearby: the earliest chair the person can actually reach (travel with traffic).
 * Then "Other salons nearby": salons Google lists that aren't on SalonChalo, nearest first (directions only).
 * Before booking, times are clock times ("Leave 3:44 → arrive 3:50"), refreshed live; countdowns only after booking.
 */
/** The app's Home (M0-Y: the landing page is `/`): ranked salons near you, the live booking, the map. */
export const metadata: Metadata = {
  title: 'Salons near you',
  description: describe,
  alternates: { canonical: HOME },
  openGraph: { ...OG, url: HOME, title: `Salons near you · ${settings.appName}` },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tile?: string; f?: string }>;
}) {
  const { tile: asked, f } = await searchParams;
  const filters = parseFilters(f);
  const db = await supabaseServer();
  const now = serverNow();
  const origin = await getOrigin();
  const [previous, live, person] = await Promise.all([previousBookings(db), liveBooking(db, now), me(db)]);
  const tile = isTile(asked) ? asked : tileFor(previous[0]?.services); // default = last service
  const [near, others] = await Promise.all([nearby(db, origin, tile, now), otherSalons(db, origin)]);
  // quick filters (M0-Q): ranks are re-numbered after filtering, so #1 is always the best you'd accept
  const ranked = near.ranked.filter((r) =>
    passes(filters, {
      open: true,
      distanceKm: r.distanceKm,
      pricePaise: r.pricePaise,
      rating: r.info.rating,
    }),
  );
  const later = near.later.filter((c) =>
    passes(filters, { open: false, distanceKm: c.distanceKm, pricePaise: null, rating: c.info.rating }),
  );
  const filtered = filters.size > 0 && near.ranked.length + near.later.length > ranked.length + later.length;
  const sent = live ? await onWaySent(live.view.booking.id) : false;

  const fastest: WalletCard[] = ranked.map((r, i) => ({
    key: r.shopId,
    pin: r.shopId,
    href: `/s/${r.info.slug}?tile=${tile}`, // sketch: tapping the open card opens the salon
    head: (
      <>
        <span className="relative shrink-0">
          <ShopPhoto photos={r.info.photos} alt={r.info.name} sizes="80px" className={growPhoto} />
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5.5 items-center justify-center rounded-pill bg-primary font-label text-[10px] font-bold text-on-primary ring-2 ring-surface">
            {i + 1}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{r.info.name}</span>
          <span className="block text-xs text-text-muted tabular-nums">
            {km(r.distanceKm)} · {copy.minAway(r.travelMin)}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <Label className="block">{copy.home.arrive}</Label>
          <span className="font-label text-lg font-bold tabular-nums">
            {clock(r.seatAt, r.info.timezone)}
          </span>
        </span>
      </>
    ),
    body: (
      <div className="space-y-3">
        <div>
          <dl className="grid grid-cols-[auto_1fr_auto] items-end gap-x-2 tabular-nums">
            <dt className="col-span-3">
              <Label>{copy.home.leaveArrive}</Label>
            </dt>
            <dd className="text-2xl leading-none font-extrabold">{clock(r.leaveBy, r.info.timezone)}</dd>
            <dd
              aria-hidden
              className="mb-1 h-px bg-[repeating-linear-gradient(90deg,currentColor_0_4px,transparent_4px_8px)] text-primary/50"
            />
            <dd className="text-2xl leading-none font-extrabold text-primary">
              {clock(r.seatAt, r.info.timezone)}
            </dd>
            <dd className="col-span-3 mt-1.5 flex items-center gap-1.5 text-xs text-text-muted">
              <Bike aria-hidden className="size-3.5" /> {copy.home.byRoad(r.travelMin)}
            </dd>
          </dl>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/book/${r.shopId}?tile=${tile}&step=2`}
            className="flex min-h-tap flex-1 items-center justify-center gap-2 rounded-md bg-primary font-bold text-on-primary shadow-glow active:scale-[0.98]"
          >
            {copy.book} · {rupees(r.pricePaise)} <ArrowRight aria-hidden className="size-4" />
          </Link>
          <Link
            href={`/s/${r.info.slug}`}
            className="flex min-h-tap items-center gap-1 rounded-md bg-surface px-3 text-sm font-bold"
          >
            {r.info.rating !== null && <Star aria-hidden className="size-3.5 fill-warn text-warn" />}
            {r.info.rating ?? copy.home.details}
          </Link>
        </div>
      </div>
    ),
  }));

  // M0-M: salons you can't get a chair at today stay listed, by their opening hours, after the ranked ones
  const notNow: WalletCard[] = later.map((c) => {
    const tz = c.info.timezone;
    const opens =
      !c.hours.open && c.hours.opensAt !== null
        ? copy.home.opensOn(dayName(c.hours.opensAt, c.hours.inDays, tz), clock(c.hours.opensAt, tz))
        : null;
    return {
      key: c.shopId,
      pin: c.shopId,
      href: `/s/${c.info.slug}?tile=${tile}`,
      head: (
        <>
          <span className="relative shrink-0">
            <ShopPhoto
              photos={c.info.photos}
              alt={c.info.name}
              sizes="80px"
              className={`${growPhoto} grayscale-[70%]`}
            />
            <span className="absolute -right-1.5 -bottom-1.5 flex size-5.5 items-center justify-center rounded-pill bg-surface-high text-text-muted ring-2 ring-surface">
              {c.hours.open ? (
                <Hourglass aria-hidden className="size-3" />
              ) : (
                <Moon aria-hidden className="size-3" />
              )}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{c.info.name}</span>
            <span className="block text-xs text-text-muted tabular-nums">
              {km(c.distanceKm)} · {copy.minAway(c.travelMin)}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <Label className="block">{c.hours.open ? copy.home.openNow : copy.home.closedNow}</Label>
            <span className="font-label text-sm font-bold text-text-muted tabular-nums">
              {c.hours.open
                ? copy.home.openTill(clock(c.hours.closesAt, tz))
                : c.hours.opensAt === null
                  ? '–'
                  : clock(c.hours.opensAt, tz)}
            </span>
          </span>
        </>
      ),
      body: (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-text-muted">
            {c.hours.open ? copy.home.fullHint(clock(c.hours.closesAt, tz)) : (opens ?? copy.home.noHours)}
          </p>
          <Link
            href={`/s/${c.info.slug}`}
            className="flex min-h-tap shrink-0 items-center gap-1 rounded-md bg-surface px-3 text-sm font-bold"
          >
            {c.info.rating !== null && <Star aria-hidden className="size-3.5 fill-warn text-warn" />}
            {c.info.rating ?? copy.home.details}
          </Link>
        </div>
      ),
    };
  });

  const past: WalletCard[] = previous.map((p) => ({
    key: p.bookingId,
    href: `/b/${p.bookingId}`, // sketch: tapping the open card opens the booking
    head: (
      <>
        <ShopPhoto photos={p.photos} alt="" sizes="40px" className="size-10 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{p.shopName}</span>
          <span className="block truncate text-xs text-text-muted">{p.services.join(' + ')}</span>
        </span>
        <span className="shrink-0 font-label text-xs font-semibold text-text-muted">
          {dayFmt.format(p.at)}
        </span>
      </>
    ),
    body: (
      <div className="flex items-center gap-2">
        <Link
          href={`/b/${p.bookingId}`}
          className="flex min-h-tap flex-1 items-center justify-between rounded-md bg-surface px-3 text-sm"
        >
          <span className="font-semibold">{copy.home.details}</span>
          <span className="font-label font-bold tabular-nums">{rupees(p.totalPaise)}</span>
        </Link>
        <Link
          href={`/book/${p.shopId}?tile=${tileFor(p.services)}&step=2&services=${p.serviceIds.join(',')}`}
          className="flex min-h-tap items-center rounded-md bg-primary px-4 text-sm font-bold text-on-primary active:scale-95"
        >
          {copy.rebook}
        </Link>
      </div>
    ),
  }));

  // M0-P: on laptops and monitors the same salons sit on a map beside the list (phones switch List / Map instead)
  const mapShops: MapShop[] = [
    ...ranked.map((r, i) => ({
      id: r.shopId,
      name: r.info.name,
      at: r.at,
      time: clock(r.seatAt, r.info.timezone),
      href: `/s/${r.info.slug}?tile=${tile}`,
      tone: i === 0 ? ('best' as const) : pinState(r.seatAt, now),
      distance: km(r.distanceKm),
      rating: r.info.rating,
      photos: r.info.photos,
      price: rupees(r.pricePaise),
      external: null,
      address: null,
    })),
    ...later.map((c) => ({
      id: c.shopId,
      name: c.info.name,
      at: { lat: c.info.lat, lng: c.info.lng },
      time: '',
      href: `/s/${c.info.slug}?tile=${tile}`,
      tone: 'none' as const,
      distance: km(c.distanceKm),
      rating: c.info.rating,
      photos: c.info.photos,
      price: null,
      external: null,
      address: null,
    })),
    ...others.map((g) => ({
      id: `g:${g.placeId}`,
      name: g.name,
      at: g.at,
      time: copy.map.notOnApp,
      href: g.mapsUrl ?? '#',
      tone: 'google' as const,
      distance: km(g.distanceKm),
      rating: null,
      photos: [],
      price: null,
      external: g.mapsUrl,
      address: g.address,
    })),
  ];

  const ring = reachRing([...ranked, ...later, ...others]); // desktop map: "5 MIN RIDE" (M0-S)
  const companions = live && (
    <>
      {live.view.booking.status === 'confirmed' && now < live.view.booking.slotStart && (
        <AddService
          bookingId={live.view.booking.id}
          options={live.addable.map((o) => ({ ...o, price: rupees(o.pricePaise) }))}
        />
      )}
      <OnMyWay view={live.view} now={now} tz={live.info.timezone} sent={sent} />
      <DelayChoice view={live.view} tz={live.info.timezone} />
    </>
  );

  // phones: one column. Laptops (M0-S): the map fills the screen, the list floats on it at the left, and a booking
  // rides on top as the journey bar (Apple Maps panels, Flighty line, Airbnb pins; see decisions.md).
  return (
    <main className="mx-auto max-w-md p-4 lg:fixed lg:inset-x-0 lg:top-16 lg:bottom-0 lg:max-w-none lg:p-0">
      <PinLink />
      <h1 className="sr-only">
        {settings.appName}: {tagline}
      </h1>
      <div className="space-y-5 lg:absolute lg:inset-y-4 lg:left-4 lg:z-20 lg:w-[33rem] lg:overflow-y-auto lg:overscroll-contain lg:rounded-hero lg:bg-surface lg:p-5 lg:shadow-float lg:no-scrollbar">
        <LiveRefresh
          channels={[
            ...ranked.map((r) => channels.shop(r.shopId)),
            ...(live ? [channels.booking(live.view.booking.id)] : []),
          ]}
        />
        <HomeBar location={origin} who={person && { photo: person.photo }} />

        <form action="/map" className="relative">
          <Search aria-hidden className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-text-muted" />
          <input
            name="q"
            placeholder={copy.search}
            aria-label={copy.search}
            className="min-h-tap w-full rounded-pill bg-surface-high pr-4 pl-11 placeholder:text-text-muted"
          />
        </form>

        {live && (
          <section className="space-y-2.5 lg:hidden" aria-label={copy.tracker.title}>
            <BookingStrip view={live.view} info={live.info} now={now} />
            {companions}
          </section>
        )}
        {/* small laptops: the journey bar heads the panel (the map beside it is too narrow for it) */}
        {live && (
          <div className="hidden lg:block xl:hidden">
            <JourneyBar view={live.view} info={live.info} now={now}>
              {companions}
            </JourneyBar>
          </div>
        )}
        {/* laptops keep browsing next to the journey bar; phones show the booking instead */}
        <div className={live ? 'hidden space-y-3 lg:block' : 'space-y-3'}>
          <ServiceTiles selected={tile} variant="circles" />
          <FilterChips tile={tile} on={filters} />
        </div>

        {past.length > 0 && (
          <section className="space-y-2">
            <Label className="px-1">{copy.previousBookings}</Label>
            <Wallet label={copy.previousBookings} cards={past} />
          </section>
        )}

        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="min-w-0">
              <Label className="block">{copy.home.fastest}</Label>
              <span className="text-xs text-text-muted">{copy.home.fastestHint}</span>
            </span>
            <ViewSwitch view="list" tile={tile} />
          </div>
          {filtered && fastest.length + notNow.length === 0 && (
            <p className="rounded-card bg-surface-low p-4 text-center text-sm text-text-muted">
              {copy.filters.none}{' '}
              <Link href={`${HOME}?tile=${tile}`} className="font-bold text-primary">
                {copy.filters.clear}
              </Link>
            </p>
          )}
          {fastest.length === 0 && notNow.length > 0 && (
            <p className="px-1 text-sm text-text-muted">{copy.home.allClosed}</p>
          )}
          {fastest.length + notNow.length > 0 ? (
            <Wallet key={f ?? ''} label={copy.home.fastest} cards={[...fastest, ...notNow]} />
          ) : filtered ? null : (
            <p className="rounded-card bg-surface-low p-4 text-center text-sm text-text-muted">
              {copy.home.none}
            </p>
          )}
        </section>

        {others.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-end justify-between gap-2 px-1">
              <Label>{copy.home.others}</Label>
              <span className="text-xs text-text-muted">{copy.home.othersHint}</span>
            </div>
            <ul className="divide-y divide-surface-high overflow-hidden rounded-card bg-surface shadow-card">
              {others.slice(0, OTHERS_SHOWN).map((g) => (
                <li
                  key={g.placeId}
                  data-pin={`g:${g.placeId}`}
                  className="transition-colors data-[hot]:bg-ok-bg"
                >
                  <Link
                    href={`/map?tile=${tile}&pick=g:${encodeURIComponent(g.placeId)}`}
                    className="flex min-h-tap items-center gap-3 px-4 py-3 active:bg-surface-low"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-high">
                      <Scissors aria-hidden className="size-4 text-text-muted" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{g.name}</span>
                      {g.address && (
                        <span className="block truncate text-xs text-text-muted">{g.address}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block font-label text-sm font-bold">{km(g.distanceKm)}</span>
                      <span className="block text-[11px] text-text-muted">{copy.minAway(g.travelMin)}</span>
                    </span>
                    <CornerUpRight aria-hidden className="size-4 shrink-0 text-text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between gap-2 px-1 text-[11px] text-text-muted">
              <span>{copy.home.fromGoogle}</span>
              {others.length > OTHERS_SHOWN && (
                <Link
                  href={`/map?tile=${tile}`}
                  className="flex min-h-tap items-center gap-1 text-xs font-bold text-primary"
                >
                  {copy.home.seeAll(others.length)} <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              )}
            </p>
          </section>
        )}
      </div>

      <aside aria-label={copy.map.heading} className="hidden bg-map-land lg:absolute lg:inset-0 lg:block">
        <DesktopOnly>
          <MapExplorer
            origin={origin}
            shops={mapShops}
            label={copy.map.heading}
            layout="side"
            initial={live?.view.booking.shopId}
            inset={live ? BOOKED_INSET : PANEL_INSET}
            reach={ring && { km: ring.km, label: copy.map.reach(ring.minutes) }}
          />
        </DesktopOnly>
      </aside>

      {live && (
        <div className="absolute top-4 right-4 left-[calc(33rem+2rem)] z-20 hidden xl:block">
          <JourneyBar view={live.view} info={live.info} now={now}>
            {companions}
          </JourneyBar>
        </div>
      )}
    </main>
  );
}
