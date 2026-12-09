/**
 * "Your booking" on laptops (M0-S): a journey bar floating over the full-bleed map, the trip as one live line,
 * Leave → Arrive → In the chair → Done (Flighty). Above it the salon, where you stand now and the live map link;
 * under it the same companions phones show under their card (Add service, I'm on my way, the delay question).
 * Minimises to a dark capsule (Live Activity). Phones keep BookingStrip.
 */
import type { TrackerView } from '@barber/core';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Countdown } from '@/components/countdown';
import { JourneyLine, JourneyShell, type Stop } from '@/components/journey-line';
import { Label, Pill, PulseDot } from '@/components/kit';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { clock } from '@/lib/format';

type Info = { name: string; photos: string[]; timezone: string };

export function JourneyBar({
  view: v,
  info,
  now,
  children,
}: {
  view: TrackerView;
  info: Info;
  now: number;
  /** The companions (each renders only when it applies). */
  children?: ReactNode;
}) {
  const tz = info.timezone;
  const b = v.booking;
  const leaving = b.status === 'confirmed' && v.leaveAt !== null && v.leaveAt > now;
  const late = v.delayMin > 0;
  const stops: Stop[] = [
    ...(v.leaveAt !== null
      ? [{ key: 'leave' as const, label: copy.journey.leave, at: v.leaveAt, time: clock(v.leaveAt, tz) }]
      : []),
    ...(v.arriveAt !== null
      ? [{ key: 'arrive' as const, label: copy.journey.arrive, at: v.arriveAt, time: clock(v.arriveAt, tz) }]
      : []),
    {
      key: 'chair',
      label: copy.journey.chair,
      at: v.effectiveStart,
      time: clock(v.effectiveStart, tz),
      was: late ? clock(b.slotStart, tz) : null,
      note: v.barberName && copy.journey.with(v.barberName),
    },
    { key: 'done', label: copy.journey.done, at: v.doneAt, time: clock(v.doneAt, tz) },
  ];
  const status = leaving ? (
    <Countdown
      to={v.leaveAt!}
      className="font-label text-3xl leading-none font-bold text-primary tabular-nums"
    />
  ) : (
    <span className="font-label text-xl leading-none font-bold text-primary">
      {b.status === 'arrived'
        ? copy.strip.checkedIn
        : b.status === 'in_service'
          ? copy.journey.doneBy(clock(v.doneAt, tz))
          : copy.strip.leaveNow}
    </span>
  );
  const capsule = (
    <>
      <PulseDot />
      <span className="truncate font-bold">{info.name}</span>
      <span aria-hidden className="text-on-board/40">
        ·
      </span>
      {leaving ? (
        <span className="flex shrink-0 items-baseline gap-1.5">
          <span className="text-on-board/70">{copy.strip.leaveIn}</span>
          <Countdown to={v.leaveAt!} className="font-label font-bold text-board-accent tabular-nums" />
        </span>
      ) : (
        <span className="shrink-0 font-label font-bold text-board-accent">
          {copy.strip.chairAt(clock(v.effectiveStart, tz))}
        </span>
      )}
    </>
  );

  return (
    <JourneyShell capsule={capsule}>
      <header className="flex items-center gap-4 pr-10">
        <ShopPhoto photos={info.photos} alt="" sizes="56px" className="size-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <Label className="flex items-center gap-2">
            <PulseDot /> {copy.journey.label}
          </Label>
          <p className="flex items-center gap-2">
            <span className="truncate text-lg font-bold">{info.name}</span>
            <span className="shrink-0 rounded-sm bg-surface-high px-1.5 py-0.5 font-label text-[11px] font-bold tracking-wider">
              {b.code}
            </span>
          </p>
          <p className="truncate text-xs text-text-muted">
            {v.services.join(' + ')}
            {(b.status === 'confirmed' || b.status === 'arrived') &&
              ` · ${copy.journey.ahead(v.queue.ahead)}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          {leaving && <Label>{copy.strip.leaveIn}</Label>}
          {status}
          {late && <Pill tone="warn">{copy.strip.late(v.delayMin)}</Pill>}
        </div>
        <Link
          href={`/b/${b.id}`}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-pill bg-primary px-5 text-sm font-bold text-on-primary shadow-glow transition-transform active:scale-[0.97]"
        >
          {copy.strip.open} <ArrowRight aria-hidden className="size-4" />
        </Link>
      </header>
      <JourneyLine stops={stops} status={b.status} now={now} ride={b.travelMin} />
      <div className="flex items-start gap-3 empty:hidden [&>*]:min-w-0 [&>*]:flex-1">{children}</div>
    </JourneyShell>
  );
}
