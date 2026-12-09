/**
 * A finished booking (opened from Home "Previous bookings"). Layout after the user's reference (1 Dec 2026), a
 * flight-details screen: photo hero with the place's name, one main action (Book this again), a one-line status,
 * then a "visit pass" card: token tag, start ──✂ minutes── end, status pills, a dashed divider, services | barber.
 */
import { HOME } from '@/lib/routes';
import { ArrowLeft, ChevronRight, CircleCheck, MapPin, Scissors, Store } from 'lucide-react';
import Link from 'next/link';
import { tileFor, type pastBooking } from '@/lib/data';
import { Pill } from '@/components/kit';
import { ShareButton } from '@/components/share-button';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { clock, rupees } from '@/lib/format';

type Past = NonNullable<Awaited<ReturnType<typeof pastBooking>>>;
const round =
  'flex size-10 items-center justify-center rounded-pill bg-surface/90 text-text shadow-card backdrop-blur';
const dashed = 'border-t border-dashed border-text-muted/30';

/** "3:23 PM" → big 3:23 + small PM, so the time never wraps. */
function Time({ at, tz, className = '' }: { at: number | null; tz: string; className?: string }) {
  if (at === null) return <span className={`font-label text-3xl font-bold ${className}`}>–</span>;
  const [hm, ampm] = clock(at, tz).split(' ');
  return (
    <span className={`font-label text-3xl font-bold whitespace-nowrap tabular-nums ${className}`}>
      {hm}
      <span className="ml-0.5 text-sm font-semibold text-text-muted">{ampm}</span>
    </span>
  );
}

export function PastBooking({ b }: { b: Past }) {
  const tz = b.shop?.timezone ?? 'Asia/Kolkata';
  const day = (t: number) =>
    new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: tz,
    }).format(t);
  const done = b.status === 'completed';
  const start = b.startedAt ?? b.at;
  const rebook = `/book/${b.shopId}?tile=${tileFor(b.items.map((i) => i.name).sort())}&step=2&services=${b.items.map((i) => i.id).join(',')}`;
  const status = copy.past.status[b.status] ?? b.status;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-surface-low pb-10 lg:my-8 lg:min-h-0 lg:max-w-2xl lg:overflow-hidden lg:rounded-hero lg:shadow-card">
      {/* hero */}
      <header className="relative h-80 overflow-hidden">
        <ShopPhoto
          photos={b.shop?.photos ?? []}
          alt=""
          sizes="448px"
          priority
          className="absolute inset-0 rounded-none"
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-board/40 via-board/10 to-board" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <Link href={HOME} aria-label={copy.back} className={round}>
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
          {b.shop?.slug && <ShareButton title={b.shop.name} path={`/s/${b.shop.slug}`} className={round} />}
        </div>
        <div className="absolute inset-x-0 bottom-0 space-y-1 p-5 text-center text-on-board">
          <Scissors aria-hidden className="mx-auto size-5 text-board-accent" />
          <p className="text-sm text-on-board/80">{copy.past.visitTo}</p>
          <h1 className="text-3xl leading-tight font-extrabold">{b.shop?.name}</h1>
          <p className="font-label text-sm text-on-board/80 tabular-nums">
            {day(b.at)}
            {b.minutes !== null && ` · ${b.minutes} min`} · {rupees(b.totalPaise)}
          </p>
        </div>
      </header>

      <div className="space-y-3 px-4 pt-4">
        <Link
          href={rebook}
          className="flex min-h-tap w-full items-center justify-center gap-2 rounded-md bg-primary font-bold text-on-primary shadow-glow active:scale-[0.99]"
        >
          <Scissors aria-hidden className="size-5" /> {copy.past.rebook}
        </Link>

        <p className="flex items-center gap-3 rounded-card bg-surface px-4 py-3 text-sm shadow-card">
          <CircleCheck aria-hidden className={done ? 'size-5 text-ok' : 'size-5 text-text-muted'} />
          {done && b.method
            ? copy.past.paidLine(b.method === 'upi' ? 'UPI' : 'cash', rupees(b.totalPaise))
            : copy.past.statusLine(status)}
        </p>

        {/* the visit pass */}
        <section className="space-y-4 rounded-card bg-surface p-4 shadow-card" aria-label={copy.past.title}>
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-surface-high bg-surface-low px-2 py-0.5 font-label text-xs font-bold tracking-wider">
            <Scissors aria-hidden className="size-3 text-primary" /> {b.code}
          </span>

          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3">
            <span className="text-sm font-semibold">{copy.past.start}</span>
            <span />
            <span className="text-right text-sm font-semibold">{copy.past.end}</span>
            <Time at={start} tz={tz} />
            <span className="flex items-center gap-2" aria-hidden={b.minutes === null}>
              <span className="h-px flex-1 bg-text-muted/25" />
              {b.minutes !== null && (
                <span className="flex shrink-0 items-center gap-1 rounded-pill bg-surface-low px-2 py-1 font-label text-xs font-semibold tabular-nums">
                  <Scissors aria-hidden className="size-3" /> {b.minutes} min
                </span>
              )}
              <span className="h-px flex-1 bg-text-muted/25" />
            </span>
            <Time at={b.endedAt} tz={tz} className="text-right" />
            <span className="mt-2">
              <Pill tone={done ? 'ok' : b.status === 'no_show' ? 'late' : 'neutral'}>{status}</Pill>
            </span>
            <span />
            <span className="mt-2 text-right">
              {b.method && <Pill tone="ok">{copy.past.paid(b.method)}</Pill>}
            </span>
            <span className="mt-1 text-xs text-text-muted">{day(start)}</span>
            <span />
            <span className="mt-1 text-right text-xs text-text-muted">{b.endedAt ? day(b.endedAt) : ''}</span>
          </div>

          <div className={`${dashed} grid grid-cols-2 gap-3 pt-3 text-sm`}>
            <ul className="space-y-0.5">
              {b.items.map((it, i) => (
                <li key={`${it.id}-${i}`} className="font-semibold">
                  {it.name}
                  <span className="ml-1.5 font-label font-normal text-text-muted tabular-nums">
                    {rupees(it.pricePaise)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-right">
              <span className="block font-semibold">{b.barberName ?? '–'}</span>
              <span className="text-text-muted">{copy.past.barber}</span>
            </p>
          </div>

          <p className={`${dashed} flex items-center gap-1.5 pt-3 text-xs text-text-muted`}>
            <MapPin aria-hidden className="size-3.5 text-primary" /> {b.shop?.address}
          </p>
        </section>

        {b.shop?.slug && (
          <Link
            href={`/s/${b.shop.slug}`}
            className="flex min-h-tap items-center gap-3 rounded-card bg-surface px-4 py-3 shadow-card"
          >
            <Store aria-hidden className="size-5" />
            <span className="flex-1 font-semibold">{copy.past.viewSalon}</span>
            <ChevronRight aria-hidden className="size-5 text-text-muted" />
          </Link>
        )}
      </div>
    </main>
  );
}
