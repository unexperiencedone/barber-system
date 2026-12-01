import { channels, routeTone, timeToLeave } from '@barber/core';
import { cn } from '@barber/ui';
import { ArrowLeft, Navigation } from 'lucide-react';
import Link from 'next/link';
import { AddService } from '@/components/add-service';
import { DelayChoice, OnMyWay } from '@/components/booking-extras';
import { ConfirmSubmit } from '@/components/confirm-submit';
import { Countdown } from '@/components/countdown';
import { Label, Pill, directionsUrl } from '@/components/kit';
import { LiveRefresh } from '@/components/live-refresh';
import { PastBooking } from '@/components/past-booking';
import { PushOptIn } from '@/components/push-opt-in';
import { SheetGap } from '@/components/sheet-gap';
import { ShopPhoto } from '@/components/shop-photo';
import { TrackMap } from '@/components/track-map';
import { copy } from '@/lib/copy';
import { onWaySent, pastBooking, routeTo, tracker } from '@/lib/data';
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { origin as getOrigin } from '@/lib/origin';
import { supabaseServer } from '@/lib/supabase/server';
import { cancelBooking, checkIn } from './actions';

export const metadata = { title: 'Your booking' };

const STEP = { confirmed: 0, arrived: 1, in_service: 2, completed: 3 } as const;
const FINISHED = ['completed', 'cancelled', 'no_show'];
// room the floating widgets (top) take, so the route stays visible below them
const PAD = { top: 230, bottom: 40, left: 40, right: 40 }; // the map now ends above the bottom panel

/**
 * C6 tracker as a full-screen map (user's sketch, 1 Dec 2026): tapping the booking on Home opens it.
 * Widgets float over our map; Add service sits right under the leave-time widget (outside it); "I'm on my way"
 * and the delay question are their own cards above the sheet. Finished bookings show details + Rebook instead.
 */
export default async function Tracker({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ error?: string; booked?: string }>;
}) {
  const [{ bookingId }, q] = await Promise.all([params, searchParams]);
  const db = await supabaseServer();
  const now = serverNow();
  const data = await tracker(db, bookingId, now);
  if (!data || FINISHED.includes(data.view.booking.status)) {
    const past = await pastBooking(db, bookingId);
    return past ? <PastBooking b={past} /> : <NotFound bookingId={bookingId} />;
  }

  const { view: booked, info, addable } = data;
  const tz = info.timezone;
  const status = booked.booking.status;
  const here = await getOrigin();
  const [route, sent] = await Promise.all([routeTo(here, info), onWaySent(bookingId)]);
  // live road time (traffic-aware) replaces the travel time saved at booking, so "Leave in" follows the traffic
  const v = route ? { ...booked, leaveAt: timeToLeave(booked.effectiveStart, route.minutes) } : booked;
  const tone = routeTone({
    status: v.booking.status,
    now,
    leaveAt: v.leaveAt,
    chairAt: v.effectiveStart,
    roadMin: route?.minutes ?? null,
  });
  const reached = status in STEP ? STEP[status as keyof typeof STEP] : -1;
  const leaving = status === 'confirmed' && v.leaveAt !== null && v.leaveAt > now;
  const canAdd = status === 'confirmed' && now < v.booking.slotStart;
  // D7: the barber is named only once the shop has seated you
  const barber =
    (status === 'arrived' || status === 'in_service') && v.barberName
      ? v.barberName
      : copy.tracker.barberLater;

  return (
    <main className="fixed inset-0 z-40 overflow-hidden bg-map-land">
      <LiveRefresh channels={[channels.booking(bookingId), channels.shop(info.id)]} everyMs={15_000} />
      <TrackMap
        origin={here}
        shop={{ lat: info.lat, lng: info.lng, name: info.name, photo: info.photos[0] ?? null }}
        path={route?.path ?? null}
        traffic={route?.traffic ?? []}
        tone={tone}
        pad={PAD}
      />

      {/* ---------------------------------------------------------------- floating widgets */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-bg/95 via-bg/60 to-transparent pb-8">
        <div className="pointer-events-auto mx-auto max-w-md space-y-2.5 px-4 pt-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              aria-label={copy.back}
              className="glass flex size-tap items-center justify-center rounded-pill shadow-card"
            >
              <ArrowLeft aria-hidden className="size-6" />
            </Link>
            <span className="glass rounded-pill px-3 py-2 font-label text-sm font-bold tracking-wider shadow-card">
              {copy.live.token} {v.booking.code}
            </span>
            {/* the customer's own lateness (road can't make the chair) first, then the shop's */}
            <Pill tone={tone === 'late' ? 'late' : v.delayMin > 0 ? 'warn' : 'ok'} className="shadow-card">
              {tone === 'late'
                ? copy.strip.youLate
                : v.delayMin > 0
                  ? copy.live.late(v.delayMin)
                  : copy.live.onTime}
            </Pill>
          </div>

          <dl className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="col-span-2 rounded-card bg-board px-3 py-2.5 text-on-board shadow-float">
              <dt>
                <Label className="text-on-board/70">
                  {leaving
                    ? copy.strip.leaveIn
                    : status === 'confirmed'
                      ? copy.home.leave
                      : copy.strip.status}
                </Label>
              </dt>
              <dd className="flex items-baseline justify-between gap-2">
                {leaving ? (
                  <Countdown to={v.leaveAt!} className="font-label text-3xl font-bold text-board-accent" />
                ) : (
                  <span className="font-label text-3xl font-bold text-board-accent">
                    {status === 'confirmed'
                      ? copy.strip.now
                      : status === 'arrived'
                        ? copy.strip.here
                        : copy.strip.seated}
                  </span>
                )}
                <span className="text-right text-xs text-on-board/75">
                  {copy.strip.chairAt(clock(v.effectiveStart, tz))}
                </span>
              </dd>
            </div>
            <div className="glass rounded-card px-3 py-2.5 shadow-card">
              <dt>
                <Label>{copy.live.ahead}</Label>
              </dt>
              <dd className="font-label text-3xl leading-tight font-bold">{v.queue.ahead}</dd>
            </div>
          </dl>
          {canAdd && (
            <AddService
              bookingId={bookingId}
              options={addable.map((o) => ({ ...o, price: rupees(o.pricePaise) }))}
            />
          )}
        </div>
      </div>

      {/* ---------------------------------------------------------------- bottom: own cards, then the sheet */}
      <SheetGap targetId="track-bottom" />
      <div id="track-bottom" className="absolute inset-x-0 bottom-0 z-10">
        <div className="mx-auto max-w-md space-y-2 px-4 pb-2">
          <OnMyWay view={v} now={now} tz={tz} sent={sent} />
          <DelayChoice view={v} tz={tz} className="shadow-float" />
        </div>
        <section
          aria-label={copy.tracker.title}
          className="mx-auto max-h-[52dvh] max-w-md space-y-3 overflow-y-auto rounded-t-hero bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-sheet"
        >
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-pill bg-surface-high" />
          {q.booked && (
            <p role="status" className="rounded-card bg-ok-bg p-3 text-sm font-semibold text-ok">
              {copy.tracker.booked(v.booking.code)}
            </p>
          )}
          {q.error && (
            <p role="alert" className="rounded-card bg-late-bg p-3 text-sm font-semibold text-late">
              {copy.tracker.failed}
            </p>
          )}

          <div className="flex items-center gap-3">
            <ShopPhoto photos={info.photos} alt="" sizes="48px" className="size-12 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{info.name}</span>
              <span className="block truncate text-xs text-text-muted">
                {route ? `${km(route.distanceKm)} · ${copy.live.byRoad(route.minutes)}` : info.address}
              </span>
            </span>
            <a
              href={directionsUrl(info)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-tap shrink-0 items-center gap-1.5 rounded-md bg-surface-high px-3 text-sm font-bold"
            >
              <Navigation aria-hidden className="size-4 text-primary" /> {copy.live.navigate}
            </a>
          </div>

          <ol className="grid grid-cols-4 gap-1 text-center" aria-label="Status">
            {copy.tracker.steps.map((s, i) => (
              <li
                key={s}
                aria-current={i === reached ? 'step' : undefined}
                className={cn(
                  'font-label text-xs font-semibold',
                  i <= reached ? 'text-ok' : 'text-text-muted',
                )}
              >
                <span
                  className={cn(
                    'mb-1.5 block h-1.5 rounded-pill',
                    i <= reached ? 'bg-primary' : 'bg-surface-high',
                  )}
                />
                {s}
              </li>
            ))}
          </ol>

          <div className="rounded-card bg-surface-low p-3">
            <ul className="space-y-1 text-sm">
              {v.booking.items.map((it, i) => (
                <li key={`${it.serviceId}-${i}`} className="flex justify-between gap-2">
                  <span>{v.services[i] ?? ''}</span>
                  <span className="font-label tabular-nums">{rupees(it.pricePaise)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex justify-between border-t border-surface-high pt-2 text-sm">
              <span className="text-text-muted">{barber}</span>
              <span className="font-label font-bold tabular-nums">{rupees(v.booking.totalPaise)}</span>
            </p>
          </div>

          <PushOptIn />

          {v.booking.checkinRequestedAt !== null && status === 'confirmed' ? (
            <p role="status" className="rounded-md bg-ok-bg p-3 text-center text-sm font-semibold text-ok">
              {copy.tracker.waitingCounter}
            </p>
          ) : (
            status === 'confirmed' && (
              <form action={checkIn.bind(null, bookingId)}>
                <ConfirmSubmit
                  label={copy.imHere}
                  className="flex min-h-tap w-full items-center justify-center rounded-md bg-primary font-bold text-on-primary shadow-glow active:scale-[0.99]"
                />
              </form>
            )
          )}
          {['confirmed', 'arrived'].includes(status) && (
            <form action={cancelBooking.bind(null, bookingId)}>
              <ConfirmSubmit
                label={copy.cancel}
                confirmLabel={copy.tracker.sure}
                className="min-h-tap w-full rounded-md font-bold text-late"
              />
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

function NotFound({ bookingId }: { bookingId: string }) {
  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="text-xl font-bold">Booking not found</h1>
      <p className="text-text-muted">Sign in with the account you booked with to see it.</p>
      <Link
        href={`/login?as=customer&next=/b/${bookingId}`}
        className="flex min-h-tap items-center justify-center rounded-md bg-primary font-bold text-on-primary"
      >
        Sign in
      </Link>
    </main>
  );
}
