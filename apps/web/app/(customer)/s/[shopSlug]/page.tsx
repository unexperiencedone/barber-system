import { channels, haversineKm } from '@barber/core';
import { cn } from '@barber/ui';
import {
  CalendarClock,
  Clock,
  Coffee,
  MapPin,
  Moon,
  Navigation,
  Plus,
  RefreshCw,
  Scissors,
  Star,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Dock, Label, Pill, PulseDot, StackBar, directionsUrl } from '@/components/kit';
import { LiveRefresh } from '@/components/live-refresh';
import { RouteMap } from '@/components/route-map';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import { shopDay, travelTo } from '@/lib/data';
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

const CHAIR = {
  free: { icon: UserCheck, cls: 'bg-ok-bg text-ok' },
  in_chair: { icon: Scissors, cls: 'bg-surface-high text-warn' },
  break: { icon: Coffee, cls: 'bg-surface-low text-text-muted' },
  off: { icon: Moon, cls: 'bg-surface-low text-text-muted opacity-70' },
} as const;

/** C2 shop sheet (Stitch layout). Public: QR / share link. Chairs show status only, never who is in them. */
export default async function Shop({ params }: { params: Promise<{ shopSlug: string }> }) {
  const { shopSlug } = await params;
  const db = await supabaseServer();
  const { data: shop } = await db.from('shops').select('id').eq('slug', shopSlug).maybeSingle();
  const now = serverNow();
  const day = shop && (await shopDay(db, shop.id, now));
  if (!day) notFound();
  const { info } = day;
  const tz = info.timezone;
  const origin = await getOrigin();
  const trip = await travelTo(origin, info);
  const next = day.slots[0];
  const busy = day.chairs.filter((c) => c.status === 'in_chair').length;
  const book = `/book/${info.id}`;

  return (
    <main className="mx-auto max-w-md px-4 pb-28">
      <LiveRefresh channels={[channels.shop(info.id)]} />
      <StackBar back="/" title={copy.shop.title} />

      <ul
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4"
        aria-label="Photos"
      >
        {(info.photos.length ? info.photos : ['']).map((src, i) => (
          <li key={src || i} className="w-[86%] shrink-0 snap-center">
            <ShopPhoto
              photos={src ? [src] : []}
              alt={`Inside ${info.name}`}
              sizes="(max-width: 448px) 86vw, 385px"
              priority={i === 0}
              className="aspect-[16/10] w-full rounded-card shadow-card"
            />
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-4">
        <section className="space-y-2 rounded-card bg-surface p-4 shadow-card">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-2xl font-bold">{info.name}</h2>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-text-muted">
                <MapPin aria-hidden className="size-4 text-primary" /> {info.address}
              </p>
            </div>
            {info.rating !== null && (
              <span className="flex shrink-0 items-center gap-1 rounded-pill bg-surface-high px-2.5 py-1 font-label text-sm font-bold">
                <Star aria-hidden className="size-4 fill-warn text-warn" /> {info.rating}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Pill>
              <Scissors aria-hidden className="size-3" /> {copy.shop.chairs(info.chairs)}
            </Pill>
            <Pill tone="ok">
              <Navigation aria-hidden className="size-3" /> {km(haversineKm(origin, info))} ·{' '}
              {copy.shop.away(trip.minutes)}
            </Pill>
          </div>
        </section>

        <section
          className="space-y-3 rounded-card bg-surface p-4 shadow-card"
          aria-label={copy.shop.liveQueue}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <PulseDot />
              <Pill tone="live">{copy.shop.liveQueue}</Pill>
            </span>
            <Label className="flex items-center gap-1 normal-case">
              <RefreshCw aria-hidden className="size-3.5" /> {copy.shop.autoRefresh}
            </Label>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xl font-bold tabular-nums">
                {next ? copy.shop.nextFree(clock(next.start, tz)) : copy.shop.noSlots}
              </p>
              <p className="text-xs text-text-muted">{copy.shop.busy(busy, day.chairs.length)}</p>
            </div>
            {next && (
              <span className="rounded-md bg-ok-bg px-2 py-1 font-label text-xs font-bold text-ok tabular-nums">
                {copy.shop.leave(clock(trip.leaveFor(next.start), tz))}
              </span>
            )}
          </div>
          <ul
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${Math.min(day.chairs.length, 4)}, minmax(0, 1fr))` }}
          >
            {day.chairs.map((c) => {
              const { icon: Icon, cls } = CHAIR[c.status];
              return (
                <li key={c.chairNo} className={cn('flex flex-col items-center rounded-md p-1.5', cls)}>
                  <Icon aria-hidden className="size-4" />
                  <span className="mt-0.5 font-label text-[10px] text-text-muted">Chair {c.chairNo}</span>
                  <span className="font-label text-[10px] font-bold">{copy.shop.chairStatus[c.status]}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {day.slots.length > 0 && (
          <section className="space-y-2 rounded-card bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{copy.shop.express}</h3>
              <Label className="text-primary">{copy.shop.today}</Label>
            </div>
            <ul className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
              {day.slots.slice(0, 6).map((s, i) => (
                <li key={s.start} className="shrink-0">
                  <Link
                    href={`${book}?step=2&at=${s.start}`}
                    className={cn(
                      'flex min-h-tap flex-col items-center justify-center rounded-md px-3 py-2 active:scale-95',
                      i === 0 ? 'bg-primary text-on-primary shadow-glow' : 'bg-surface-high',
                    )}
                  >
                    <span className="font-label text-sm font-bold tabular-nums">{clock(s.start, tz)}</span>
                    <span
                      className={cn('font-label text-[10px]', i === 0 ? 'opacity-90' : 'text-text-muted')}
                    >
                      {i === 0 ? copy.shop.soonest : copy.shop.open}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="space-y-2 rounded-card bg-surface p-4 shadow-card" aria-labelledby="rate-list">
          <div>
            <h3 id="rate-list" className="text-lg font-semibold">
              {copy.shop.rateList}
            </h3>
            <p className="text-xs text-text-muted">{copy.shop.rateHint}</p>
          </div>
          <ul className="space-y-2">
            {day.state.services.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-md bg-surface-low py-2 pr-2 pl-3"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{s.name}</span>
                  <span className="flex items-center gap-1 text-xs text-text-muted tabular-nums">
                    <Clock aria-hidden className="size-3" /> {s.baseMin} min
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-label font-bold tabular-nums">{rupees(s.pricePaise)}</span>
                  <Link
                    href={`${book}?services=${s.id}`}
                    aria-label={copy.shop.add(s.name)}
                    className="flex size-tap items-center justify-center rounded-pill bg-surface-high active:scale-90"
                  >
                    <Plus aria-hidden className="size-5" />
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2 rounded-card bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <MapPin aria-hidden className="size-4 text-primary" /> {copy.shop.reach}
            </span>
            <span className="truncate text-xs text-text-muted">{info.address}</span>
          </div>
          <RouteMap from={origin} to={info} shopName={info.name} />
        </section>
      </div>

      <Dock className="flex items-center gap-2">
        <a
          href={directionsUrl(info)}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-tap flex-1 items-center justify-center gap-1.5 rounded-md bg-surface-high font-bold active:scale-95"
        >
          <Navigation aria-hidden className="size-5 text-primary" /> {copy.shop.directions}
        </a>
        <Link
          href={book}
          className="flex min-h-tap flex-[1.8] items-center justify-center gap-2 rounded-md bg-primary font-bold text-on-primary shadow-glow active:scale-95"
        >
          <CalendarClock aria-hidden className="size-5" /> {copy.shop.bookTime}
        </Link>
      </Dock>
    </main>
  );
}
