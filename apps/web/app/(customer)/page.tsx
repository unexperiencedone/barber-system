import { channels } from '@barber/core';
import { Button, Card, SectionLabel, StatusBadge } from '@barber/ui';
import { Bell, MapPin, Search, Star } from 'lucide-react';
import Link from 'next/link';
import { LiveRefresh } from '@/components/live-refresh';
import { ServiceTiles } from '@/components/service-tiles';
import { copy } from '@/lib/copy';
import { isTile, nearby, previousBookings, tileFor } from '@/lib/data';
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

/** Home, Direction A order: location → service tiles → hero → search → free near you → previous → nav. */
export default async function Home({ searchParams }: { searchParams: Promise<{ tile?: string }> }) {
  const { tile: asked } = await searchParams;
  const db = await supabaseServer();
  const now = serverNow();
  const previous = await previousBookings(db);
  const tile = isTile(asked) ? asked : tileFor(previous[0]?.services); // default = last service
  const ranked = await nearby(db, settings.defaultLocation, tile, now);
  const [hero, ...rest] = ranked;

  return (
    <main className="mx-auto max-w-md space-y-5 p-4">
      <LiveRefresh channels={ranked.map((r) => channels.shop(r.shopId))} />
      <header className="flex items-center justify-between">
        <p className="flex items-center gap-1 font-semibold">
          <MapPin aria-hidden className="size-5 text-primary" /> {settings.defaultLocation.label}
        </p>
        <Link
          href="/bookings"
          aria-label="Alerts"
          className="flex min-h-tap min-w-tap items-center justify-center"
        >
          <Bell aria-hidden className="size-6" />
        </Link>
      </header>

      <section className="space-y-2">
        <h1 className="text-xl font-bold">{copy.whatToday}</h1>
        <ServiceTiles selected={tile} />
      </section>

      {hero ? (
        <Card className="space-y-3 bg-bg ring-2 ring-primary">
          <SectionLabel>{copy.bestForYou}</SectionLabel>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-bold">{hero.info.name}</p>
              <p className="text-sm text-text-muted">
                {km(hero.distanceKm)} · {copy.minAway(hero.travelMin)} · {rupees(hero.pricePaise)}
              </p>
            </div>
            {hero.info.rating !== null && (
              <span className="flex items-center gap-1 text-sm font-semibold tabular-nums">
                <Star aria-hidden className="size-4" /> {hero.info.rating}
              </span>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-2 tabular-nums">
            <div>
              <dt className="text-xs text-text-muted">{copy.chairFree}</dt>
              <dd className="text-2xl font-extrabold">{clock(hero.seatAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">{copy.leaveBy}</dt>
              <dd className="text-2xl font-extrabold">{clock(hero.leaveBy)}</dd>
            </div>
          </dl>
          <Button asChild variant="action" className="w-full">
            <Link href={`/book/${hero.shopId}?tile=${tile}`}>{copy.book}</Link>
          </Button>
        </Card>
      ) : (
        <Card>{copy.noSlots}</Card>
      )}

      <form action="/map" className="relative">
        <Search aria-hidden className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-muted" />
        <input
          name="q"
          placeholder={copy.search}
          aria-label={copy.search}
          className="min-h-tap w-full rounded-pill border bg-surface pr-3 pl-10"
        />
      </form>

      {rest.length > 0 && (
        <section className="space-y-2">
          <SectionLabel>
            {copy.freeNearYou} <span className="font-normal normal-case">· {copy.freeNearYouHint}</span>
          </SectionLabel>
          <ul className="divide-y rounded-card border">
            {rest.map((r) => (
              <li key={r.shopId}>
                <Link
                  href={`/book/${r.shopId}?tile=${tile}`}
                  className="flex min-h-tap items-center justify-between gap-2 p-3"
                >
                  <span>
                    <span className="block font-semibold">{r.info.name}</span>
                    <span className="text-sm text-text-muted tabular-nums">
                      {km(r.distanceKm)} · {r.travelMin} + {r.waitMin} min
                    </span>
                  </span>
                  <StatusBadge tone={r.waitMin <= 10 ? 'ok' : 'warn'}>{clock(r.seatAt)}</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {previous.length > 0 && (
        <section className="space-y-2">
          <SectionLabel>{copy.previousBookings}</SectionLabel>
          <ul className="space-y-2">
            {previous.map((p) => (
              <li key={p.bookingId}>
                <Card className="flex items-center justify-between gap-2">
                  <span>
                    <span className="block font-semibold">{p.shopName}</span>
                    <span className="text-sm text-text-muted">{p.services.join(' + ')}</span>
                  </span>
                  <Button asChild variant="secondary">
                    <Link href={`/book/${p.shopId}?tile=${tileFor(p.services)}`}>{copy.rebook}</Link>
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
