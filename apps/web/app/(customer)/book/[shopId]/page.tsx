import { serviceDuration } from '@barber/core';
import { cn } from '@barber/ui';
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  CalendarDays,
  Clock,
  Info,
  Lock,
  MapPin,
  Moon,
  Star,
  Store,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { BookingBar, Label, Pill, PickMark, StackBar, cta, pickCard } from '@/components/kit';
import { ServicePicker } from '@/components/service-picker';
import { ShopPhoto } from '@/components/shop-photo';
import { ConfirmButton } from '@/components/confirm-button';
import { HoldTimer } from '@/components/hold-timer';
import { GoogleSignIn } from '@/components/sign-in';
import { confirmBooking, holdSlot } from './actions';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import { isTile, shopDay, travelTo } from '@/lib/data';
import { clock, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { DEFAULT_TILE, settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Book' }; // never in search (M0-X)

type Query = {
  tile?: string;
  step?: string;
  services?: string;
  at?: string;
  until?: string; // hold expiry, set by holdSlot
  taken?: string; // the picked time went to someone else
  busy?: string; // the shop was busy confirming another booking
};

/**
 * Booking, three steps on one route (Stitch C3 → C4 → confirm). Real slots from core findSlots; Continue takes a
 * 2-minute hold (holdSlot) and Confirm runs core `book` (confirmBooking). Google sign-in only here (D3). Any barber (D7).
 */
export default async function Book({
  params,
  searchParams,
}: {
  params: Promise<{ shopId: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ shopId }, q] = await Promise.all([params, searchParams]);
  const tile = isTile(q.tile) ? q.tile : DEFAULT_TILE;
  const step = q.step === '2' || q.step === '3' ? Number(q.step) : 1;
  const asked = q.services?.split(',').filter(Boolean);
  const db = await supabaseServer();
  const [day, { data: auth }] = await Promise.all([
    shopDay(db, shopId, serverNow(), tile, asked),
    db.auth.getUser(),
  ]);
  if (!day) notFound();
  const { info } = day;
  const tz = info.timezone;
  const ids = day.tileIds ?? [];
  const base = `/book/${shopId}?tile=${tile}`;
  const withServices = (s: number) => `${base}&step=${s}&services=${ids.join(',')}`;
  const chosen = day.slots.find((s) => String(s.start) === q.at) ?? day.slots[0];
  const trip = step > 1 ? await travelTo(await getOrigin(), info) : null;
  const picked = day.state.services.filter((s) => ids.includes(s.id));
  const names = picked.map((s) => s.name);
  const chairMin = picked.length ? serviceDuration(picked) : 0;
  const total = rupees(day.pricePaise);

  const header = (
    <div className="flex items-center justify-between gap-2 px-1 pt-2">
      <Pill tone="live" className="shrink-0 whitespace-nowrap">
        {copy.booking.step(step)}
      </Pill>
      <span className="flex min-w-0 items-center gap-1 font-label text-xs text-text-muted">
        <MapPin aria-hidden className="size-4 shrink-0 fill-primary/20 text-primary" />
        <span className="truncate">{info.address}</span>
      </span>
    </div>
  );

  if (step === 1) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 pb-32 lg:max-w-2xl lg:pb-12">
        <StackBar back={`/s/${info.slug}`} title={copy.booking.servicesTitle} />
        {header}
        <p className="px-1 text-sm text-text-muted">{copy.booking.servicesHint}</p>
        <ServicePicker services={day.state.services} initial={ids} next={`${base}&step=2`} />
        <section className="flex items-start gap-3.5 rounded-card bg-surface-low p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-ok-bg text-ok">
            <BadgeCheck aria-hidden className="size-5" />
          </span>
          <span className="space-y-1">
            <span className="flex flex-wrap items-center gap-2">
              <strong className="text-sm">{copy.booking.barber}</strong>
              <Pill tone="ok">{copy.booking.shopFlow}</Pill>
            </span>
            <span className="block text-xs leading-relaxed text-text-muted">{copy.booking.barberHint}</span>
          </span>
        </section>
      </main>
    );
  }

  const until = Number(q.until) || 0;
  const pickFields = chosen && (
    <>
      <input type="hidden" name="shopId" value={shopId} />
      <input type="hidden" name="tile" value={tile} />
      <input type="hidden" name="services" value={ids.join(',')} />
      <input type="hidden" name="at" value={chosen.start} />
    </>
  );

  if (step === 3) {
    const row = 'flex items-center gap-3 text-sm';
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 pb-44 lg:max-w-2xl lg:pb-12">
        <StackBar back={`${withServices(2)}&at=${chosen?.start ?? ''}`} title={copy.booking.confirmTitle} />
        {header}
        <section className="divide-y divide-border rounded-hero bg-surface shadow-card">
          <div className="flex items-center gap-3 p-4">
            <ShopPhoto photos={info.photos} alt="" sizes="56px" className="size-14 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate font-bold">{info.name}</span>
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-text-muted">
                {info.rating !== null && (
                  <span className="flex shrink-0 items-center gap-0.5 font-semibold text-text">
                    <Star aria-hidden className="size-3.5 fill-warn text-warn" /> {info.rating}
                  </span>
                )}
                <span className="truncate">{info.address}</span>
              </span>
            </span>
          </div>
          {chosen && (
            <ul className="space-y-2.5 p-4">
              <li className={row}>
                <CalendarDays aria-hidden className="size-4.5 shrink-0 text-primary" />
                <span className="font-semibold tabular-nums">
                  {copy.booking.when(clock(chosen.start, tz))}
                </span>
              </li>
              <li className={row}>
                <Clock aria-hidden className="size-4.5 shrink-0 text-primary" />
                <span className="tabular-nums">{copy.booking.chairTime(chairMin)}</span>
              </li>
              {trip && (
                <li className={row}>
                  <Bike aria-hidden className="size-4.5 shrink-0 text-primary" />
                  <span className="tabular-nums">
                    {copy.booking.leaveAround(clock(trip.leaveFor(chosen.start), tz), trip.minutes)}
                  </span>
                </li>
              )}
            </ul>
          )}
          <dl className="space-y-2 p-4 text-sm">
            {picked.map((s) => (
              <div key={s.id} className="flex justify-between gap-3">
                <dt>
                  {s.name}
                  <span className="block text-xs text-text-muted">{copy.booking.anyBarber}</span>
                </dt>
                <dd className="font-label font-semibold tabular-nums">{rupees(s.pricePaise)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-border pt-2 font-bold">
              <dt>{copy.booking.total}</dt>
              <dd className="font-label tabular-nums">{total}</dd>
            </div>
          </dl>
        </section>

        {chosen && (
          <p className="flex gap-3 rounded-card bg-surface-low p-4 text-xs leading-relaxed text-text-muted">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="block text-sm text-text">
                {copy.booking.arriveBy(clock(chosen.start, tz))}
              </strong>
              {copy.booking.rule}
            </span>
          </p>
        )}
        {!auth.user && (
          <section className="space-y-2 rounded-card bg-surface p-4 shadow-card">
            <p className="text-sm text-text-muted">{copy.signInToBook}</p>
            <GoogleSignIn
              next={`${withServices(3)}&at=${chosen?.start ?? ''}&until=${until}`}
              clientId={settings.googleClientId}
            />
          </section>
        )}
        {q.busy && (
          <p className="rounded-card bg-warn-bg p-3 text-sm font-semibold text-warn">{copy.booking.busy}</p>
        )}
        <BookingBar
          total={total}
          meta={copy.booking.payAtShop}
          note={until > 0 && <HoldTimer until={until} />}
        >
          <form action={confirmBooking}>
            {pickFields}
            <ConfirmButton disabled={!auth.user || !chosen} className={cta}>
              {copy.booking.confirm} <ArrowRight aria-hidden className="size-5" />
            </ConfirmButton>
          </form>
        </BookingBar>
      </main>
    );
  }

  // step 2: pick a slot (C4)
  const soon = day.slots.slice(0, 4);
  const later = day.slots.slice(4, 12);
  const slotGroup = (title: string, icon: ReactNode, slots: typeof day.slots) =>
    slots.length > 0 && (
      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          {icon} {title}
        </h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {slots.map((s) => {
            const on = s.start === chosen?.start;
            return (
              <li key={s.start}>
                <Link
                  href={`${withServices(2)}&at=${s.start}`}
                  aria-current={on ? 'true' : undefined}
                  scroll={false}
                  className={cn(pickCard(on), 'flex min-h-tap items-center justify-between gap-2 p-3')}
                >
                  <span>
                    <span className="block font-label text-lg font-bold tabular-nums">
                      {clock(s.start, tz)}
                    </span>
                    <span className="text-xs text-text-muted">{copy.booking.anyBarber}</span>
                  </span>
                  <PickMark on={on} one />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pb-44 lg:max-w-2xl lg:pb-12">
      <StackBar back={withServices(1)} title={copy.booking.pickTitle} />
      <div className="flex items-center justify-between gap-2 px-1 pt-2">
        <Pill tone="live">{copy.booking.step(2)}</Pill>
        <Pill>
          <Store aria-hidden className="size-3.5" /> {info.name}
        </Pill>
      </div>

      {q.taken && (
        <p role="alert" className="rounded-card bg-late-bg p-3 text-sm font-semibold text-late">
          {copy.booking.taken}
        </p>
      )}

      <section className="space-y-2">
        <Label>{copy.booking.selectDate}</Label>
        <ul className="flex gap-2">
          <li className="flex flex-col rounded-card bg-primary px-4 py-2.5 text-on-primary shadow-glow">
            <span className="font-label font-semibold">{copy.shop.today}</span>
          </li>
          <li className="flex flex-col rounded-card bg-surface-high px-4 py-2.5 text-text-muted opacity-60">
            <span className="font-label font-semibold">{copy.booking.tomorrow}</span>
            <span className="font-label text-[10px]">{copy.booking.soon}</span>
          </li>
        </ul>
      </section>

      <section className="flex items-center justify-between gap-3 rounded-card bg-surface-low p-3">
        <span className="flex min-w-0 items-center gap-3">
          <ShopPhoto photos={info.photos} alt="" sizes="40px" className="size-10 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{info.name}</span>
            <span className="block truncate text-xs text-text-muted">{names.join(' + ')}</span>
          </span>
        </span>
        {info.rating !== null && (
          <span className="flex shrink-0 items-center gap-1 rounded-pill bg-surface px-2.5 py-1 font-label text-xs font-bold shadow-card">
            <Star aria-hidden className="size-3.5 fill-warn text-warn" /> {info.rating}
          </span>
        )}
      </section>

      {day.slots.length === 0 && (
        <p className="rounded-card bg-surface-low p-4 text-center text-text-muted">
          {ids.length ? copy.shop.noSlots : copy.booking.noService}
        </p>
      )}
      {slotGroup(copy.shop.soonest, <Clock aria-hidden className="size-4 text-primary" />, soon)}
      {slotGroup(copy.booking.later, <Moon aria-hidden className="size-4 text-text-muted" />, later)}

      {chosen && trip && (
        <section className="flex items-start gap-3 rounded-card bg-surface-low p-3.5">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-pill bg-live text-on-live">
            <Bike aria-hidden className="size-4" />
          </span>
          <span className="space-y-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <strong className="text-sm tabular-nums">
                {clock(chosen.start, tz)} · {copy.booking.anyBarber}
              </strong>
              <Pill tone="live">{copy.booking.onTrack}</Pill>
            </span>
            <span className="block text-xs leading-relaxed text-text-muted">
              {copy.booking.leaveAround(clock(trip.leaveFor(chosen.start), tz), trip.minutes)}
            </span>
          </span>
        </section>
      )}

      {chosen && (
        <BookingBar
          total={total}
          meta={`${copy.booking.when(clock(chosen.start, tz))} · ${names.join(' + ')}`}
          note={
            <p className="flex items-center gap-1 font-label text-[11px] text-primary">
              <Lock aria-hidden className="size-3.5" /> {copy.booking.held}
            </p>
          }
        >
          <form action={holdSlot}>
            {pickFields}
            <ConfirmButton className={cta}>
              {copy.booking.continue} <ArrowRight aria-hidden className="size-5" />
            </ConfirmButton>
          </form>
        </BookingBar>
      )}
    </main>
  );
}
