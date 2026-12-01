import { channels } from '@barber/core';
import { ArrowRight, Bike, CornerUpRight, Scissors, Search, Star } from 'lucide-react';
import Link from 'next/link';
import { AddService } from '@/components/add-service';
import { BookingStrip, DelayChoice, OnMyWay } from '@/components/booking-extras';
import { HomeBar, Label } from '@/components/kit';
import { LiveRefresh } from '@/components/live-refresh';
import { ServiceTiles } from '@/components/service-tiles';
import { ShopPhoto } from '@/components/shop-photo';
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
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

const OTHERS_SHOWN = 8; // the rest are one tap away on the Maps tab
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
export default async function Home({ searchParams }: { searchParams: Promise<{ tile?: string }> }) {
  const { tile: asked } = await searchParams;
  const db = await supabaseServer();
  const now = serverNow();
  const origin = await getOrigin();
  const [previous, live, person] = await Promise.all([previousBookings(db), liveBooking(db, now), me(db)]);
  const tile = isTile(asked) ? asked : tileFor(previous[0]?.services); // default = last service
  const [ranked, others] = await Promise.all([nearby(db, origin, tile, now), otherSalons(db, origin)]);
  const sent = live ? await onWaySent(live.view.booking.id) : false;

  const fastest: WalletCard[] = ranked.map((r, i) => ({
    key: r.shopId,
    head: (
      <>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-primary font-label text-xs font-bold text-on-primary">
          {copy.home.rank(i + 1)}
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
        <div className="flex items-center gap-3">
          <ShopPhoto
            photos={r.info.photos}
            alt={r.info.name}
            sizes="80px"
            className="size-20 shrink-0 ring-2 ring-surface"
          />
          <dl className="grid flex-1 grid-cols-[auto_1fr_auto] items-end gap-x-2 tabular-nums">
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
            href={`/book/${r.shopId}?tile=${tile}`}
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

  const past: WalletCard[] = previous.map((p) => ({
    key: p.bookingId,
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

  return (
    <main className="mx-auto max-w-md space-y-5 p-4">
      <LiveRefresh
        channels={[
          ...ranked.map((r) => channels.shop(r.shopId)),
          ...(live ? [channels.booking(live.view.booking.id)] : []),
        ]}
      />
      <HomeBar location={origin} photo={person?.photo} />

      <form action="/map" className="relative">
        <Search aria-hidden className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-text-muted" />
        <input
          name="q"
          placeholder={copy.search}
          aria-label={copy.search}
          className="min-h-tap w-full rounded-pill bg-surface-high pr-4 pl-11 placeholder:text-text-muted"
        />
      </form>

      {live ? (
        <section className="space-y-2.5" aria-label={copy.tracker.title}>
          <BookingStrip view={live.view} info={live.info} now={now} />
          {live.view.booking.status === 'confirmed' && now < live.view.booking.slotStart && (
            <AddService
              bookingId={live.view.booking.id}
              options={live.addable.map((o) => ({ ...o, price: rupees(o.pricePaise) }))}
            />
          )}
          <OnMyWay view={live.view} now={now} tz={live.info.timezone} sent={sent} />
          <DelayChoice view={live.view} tz={live.info.timezone} />
        </section>
      ) : (
        <ServiceTiles selected={tile} variant="circles" />
      )}

      {past.length > 0 && (
        <section className="space-y-2">
          <Label className="px-1">{copy.previousBookings}</Label>
          <Wallet label={copy.previousBookings} cards={past} />
        </section>
      )}

      <section className="space-y-2">
        <div className="flex items-end justify-between gap-2 px-1">
          <Label>{copy.home.fastest}</Label>
          <span className="text-xs text-text-muted">{copy.home.fastestHint}</span>
        </div>
        {fastest.length > 0 ? (
          <Wallet label={copy.home.fastest} cards={fastest} />
        ) : (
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
              <li key={g.placeId}>
                <Link
                  href={`/map?tile=${tile}&pick=g:${encodeURIComponent(g.placeId)}`}
                  className="flex min-h-tap items-center gap-3 px-4 py-3 active:bg-surface-low"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-high">
                    <Scissors aria-hidden className="size-4 text-text-muted" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{g.name}</span>
                    {g.address && <span className="block truncate text-xs text-text-muted">{g.address}</span>}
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
    </main>
  );
}
