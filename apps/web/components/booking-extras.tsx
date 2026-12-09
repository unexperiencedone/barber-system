/**
 * The active booking on Home (sketch: "small wide card") and its companions. The card only shows where you stand;
 * Add service, "I'm on my way" and the delay question each sit OUTSIDE it, below, so the card never clutters.
 */
import type { TrackerView } from '@barber/core';
import { cn } from '@barber/ui';
import { ChevronRight, Map as MapIcon, Navigation } from 'lucide-react';
import Link from 'next/link';
import { acceptShift, cancelBooking, onMyWay } from '@/app/(customer)/b/[bookingId]/actions';
import { ConfirmSubmit } from '@/components/confirm-submit';
import { Countdown } from '@/components/countdown';
import { Dismissible } from '@/components/dismissible';
import { Pill } from '@/components/kit';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { clock } from '@/lib/format';

type Info = { name: string; photos: string[]; timezone: string };

export function BookingStrip({ view: v, info, now }: { view: TrackerView; info: Info; now: number }) {
  const tz = info.timezone;
  const status = v.booking.status;
  const leaving = status === 'confirmed' && v.leaveAt !== null && v.leaveAt > now;
  return (
    <Link
      href={`/b/${v.booking.id}`}
      aria-label={`${info.name}, ${copy.strip.open}`}
      className="group block overflow-hidden rounded-hero bg-board text-on-board shadow-float active:scale-[0.99]"
    >
      <div className="flex items-center gap-3 p-3 pr-4">
        <ShopPhoto
          photos={info.photos}
          alt=""
          sizes="64px"
          priority
          className="size-16 shrink-0 ring-2 ring-board-accent/40"
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="truncate font-bold">{info.name}</span>
            <span className="shrink-0 rounded-sm bg-board-soft px-1.5 py-0.5 font-label text-[11px] font-bold tracking-wider">
              {v.booking.code}
            </span>
          </p>
          {leaving ? (
            <p className="flex items-baseline gap-2">
              <span className="font-label text-xs text-on-board/70 uppercase">{copy.strip.leaveIn}</span>
              <Countdown
                to={v.leaveAt!}
                className="font-label text-2xl font-bold tabular-nums text-board-accent"
              />
            </p>
          ) : (
            <p className="font-label text-lg font-bold text-board-accent">
              {status === 'arrived'
                ? copy.strip.checkedIn
                : status === 'in_service'
                  ? copy.strip.inChair
                  : copy.strip.leaveNow}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-on-board/75 tabular-nums">
            <span>{copy.strip.chairAt(clock(v.effectiveStart, tz))}</span>
            {v.delayMin > 0 && <span className="text-warn-bg">· {copy.strip.late(v.delayMin)}</span>}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-center gap-1 text-board-accent">
          <MapIcon aria-hidden className="size-5" />
          <ChevronRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/** Shows once the leave time has passed and they haven't checked in. Tells the counter; the late rule still applies. */
export function OnMyWay({
  view: v,
  now,
  tz,
  sent,
  className,
}: {
  view: TrackerView;
  now: number;
  tz: string;
  sent: boolean;
  className?: string;
}) {
  const due =
    v.booking.status === 'confirmed' &&
    v.booking.checkinRequestedAt === null &&
    v.leaveAt !== null &&
    now >= v.leaveAt;
  if (!due) return null;
  return (
    <section className={cn('space-y-2 rounded-card bg-warn-bg p-3 text-warn', className)}>
      {sent ? (
        <p role="status" className="flex items-center gap-2 text-sm font-bold">
          <Navigation aria-hidden className="size-4" /> {copy.onWay.sent}
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold">{copy.onWay.due}</p>
          <form action={onMyWay.bind(null, v.booking.id)}>
            <ConfirmSubmit
              label={copy.onWay.button}
              className="flex min-h-tap w-full items-center justify-center rounded-md bg-warn font-bold text-warn-bg active:scale-[0.99]"
            />
          </form>
        </>
      )}
      <p className="text-xs">{copy.onWay.rule(clock(v.lateMoveAt, tz))}</p>
    </section>
  );
}

const choiceBtn = 'min-h-tap w-full rounded-md bg-surface font-bold shadow-card';

/** The delay question (M0-Q2): only when the shop is very late. Its own card, never inside the booking card. */
export function DelayChoice({
  view: v,
  tz,
  className,
}: {
  view: TrackerView;
  tz: string;
  className?: string;
}) {
  if (v.action !== 'choose' || !['confirmed', 'arrived'].includes(v.booking.status)) return null;
  const id = v.booking.id;
  return (
    <div className={cn('rounded-card bg-warn-bg p-3', className)}>
      <Dismissible label={copy.wait} className={choiceBtn}>
        <p className="flex items-center justify-between gap-2 text-sm font-semibold text-warn">
          {copy.live.choose(v.delayMin)}
          <Pill tone="warn">{copy.live.late(v.delayMin)}</Pill>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <form action={acceptShift.bind(null, id)} className="contents">
            <ConfirmSubmit
              disabled={!v.shift}
              label={v.shift ? `${copy.shift} ${clock(v.shift.start, tz)}` : copy.shift}
              className={cn(choiceBtn, 'disabled:opacity-50')}
            />
          </form>
          <form action={cancelBooking.bind(null, id)} className="contents">
            <ConfirmSubmit
              label={copy.cancel}
              confirmLabel={copy.tracker.sure}
              className={cn(choiceBtn, 'text-late')}
            />
          </form>
        </div>
      </Dismissible>
    </div>
  );
}
