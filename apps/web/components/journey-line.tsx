'use client';
/**
 * The journey bar's live parts (M0-S). `JourneyLine`: leave → arrive → chair → done as evenly spaced stops on one
 * green line, filled up to "now" (Flighty-style); the stops' times come from core (TrackerView), this only places
 * the now-dot between them and moves it every few seconds, like Countdown ticks. `JourneyShell`: the bar, which
 * minimises to a small dark capsule and back (iOS Live Activity-style).
 */
import type { BookingStatus } from '@barber/core';
import { cn } from '@barber/ui';
import { Bike, ChevronDown, Minus } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { copy } from '@/lib/copy';

export type Stop = {
  key: 'leave' | 'arrive' | 'chair' | 'done';
  label: string;
  at: number;
  time: string;
  /** The booked time when the shop runs late (shown struck through). */
  was?: string | null;
  note?: string | null;
};

const TICK_MS = 15_000;

/** 0…1 along evenly spaced stops; the booking's status keeps it honest (no "in the chair" before check-in). */
function position(stops: Stop[], status: BookingStatus, now: number): number {
  const n = stops.length;
  if (n < 2) return 0;
  const step = 1 / (n - 1);
  let pos = 0;
  for (let i = 0; i < n - 1; i++) {
    const a = stops[i]!.at;
    const b = stops[i + 1]!.at;
    if (now >= b) pos = (i + 1) * step;
    else {
      if (now > a) pos = (i + (now - a) / (b - a)) * step;
      break;
    }
  }
  const idx = (k: Stop['key']) => stops.findIndex((s) => s.key === k);
  const chair = idx('chair') * step;
  const door = idx('arrive') >= 0 ? idx('arrive') * step : chair;
  if (status === 'confirmed') return Math.min(pos, door);
  if (status === 'arrived') return Math.min(Math.max(pos, door), chair);
  if (status === 'in_service') return Math.max(pos, chair);
  return pos;
}

export function JourneyLine({
  stops,
  status,
  now: serverNow,
  ride,
}: {
  stops: Stop[];
  status: BookingStatus;
  now: number;
  /** Minutes on the road, shown on the leave → arrive stretch. */
  ride: number | null;
}) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(t);
  }, []);
  const pos = position(stops, status, now);
  const n = stops.length;
  const rideAt = stops.findIndex((s) => s.key === 'arrive');
  return (
    <div className="relative px-2.5 pt-1">
      <div className="relative h-5">
        <div aria-hidden className="absolute inset-x-0 top-2 h-1 rounded-pill bg-surface-high" />
        <div
          aria-hidden
          className="absolute top-2 left-0 h-1 rounded-pill bg-primary transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${pos * 100}%` }}
        />
        {stops.map((s, i) => {
          const x = n < 2 ? 0 : i / (n - 1);
          const passed = pos >= x - 1e-6;
          return (
            <span
              key={s.key}
              aria-hidden
              style={{ left: `${x * 100}%` }}
              className={cn(
                'absolute top-0.5 size-4 -translate-x-1/2 rounded-pill ring-4 ring-surface transition-colors',
                passed ? 'bg-primary' : 'border-2 border-border bg-surface',
              )}
            />
          );
        })}
        {ride !== null && rideAt > 0 && (
          <span
            className="absolute top-0.5 flex h-4 -translate-x-1/2 items-center gap-1 rounded-pill bg-surface px-2 font-label text-[10px] font-bold text-text-muted ring-1 ring-border"
            style={{ left: `${((rideAt - 0.5) / (n - 1)) * 100}%` }}
          >
            <Bike aria-hidden className="size-3" /> {copy.journey.ride(ride)}
          </span>
        )}
        <span
          role="img"
          aria-label={copy.journey.now}
          style={{ left: `${pos * 100}%` }}
          className="absolute top-0 flex size-5 -translate-x-1/2 items-center justify-center transition-[left] duration-700 ease-out motion-reduce:transition-none"
        >
          <span className="absolute size-7 animate-ping rounded-pill bg-live/60 motion-reduce:animate-none" />
          <span className="size-3.5 rounded-pill bg-live ring-[3px] ring-primary" />
        </span>
      </div>
      <ol className="relative mt-3 h-[3.75rem]">
        {stops.map((s, i) => {
          const x = n < 2 ? 0 : i / (n - 1);
          const passed = pos >= x - 1e-6;
          return (
            <li
              key={s.key}
              style={{ left: `${x * 100}%` }}
              className={cn(
                'absolute top-0 w-max max-w-40',
                i === 0
                  ? '-ml-2.5'
                  : i === n - 1
                    ? '-mr-2.5 -translate-x-full text-right'
                    : '-translate-x-1/2 text-center',
              )}
            >
              <span className="block font-label text-[11px] font-bold tracking-wider text-text-muted uppercase">
                {s.label}
              </span>
              <span
                className={cn(
                  'flex items-baseline gap-1.5',
                  i === 0 ? 'justify-start' : i === n - 1 ? 'justify-end' : 'justify-center',
                )}
              >
                <span
                  className={cn(
                    'font-label text-xl font-bold tabular-nums',
                    s.was ? 'text-warn' : passed ? 'text-text-muted' : 'text-text',
                  )}
                >
                  {s.time}
                </span>
                {s.was && (
                  <s
                    className="font-label text-xs text-text-muted tabular-nums"
                    aria-label={copy.journey.wasAt(s.was)}
                  >
                    {s.was}
                  </s>
                )}
              </span>
              {s.note && <span className="block truncate text-xs text-text-muted">{s.note}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function JourneyShell({ capsule, children }: { capsule: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={copy.journey.expand}
        className="mx-auto flex h-12 max-w-full items-center gap-3 rounded-pill bg-board pr-3 pl-4 text-sm text-on-board shadow-float transition-transform active:scale-[0.98]"
      >
        {capsule}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-board-accent" />
      </button>
    );
  return (
    <section
      aria-label={copy.journey.label}
      className="glass relative space-y-5 rounded-hero bg-surface/95 p-5 shadow-float"
    >
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label={copy.journey.minimise}
        className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-pill text-text-muted hover:bg-surface-low"
      >
        <Minus aria-hidden className="size-5" />
      </button>
      {children}
    </section>
  );
}
