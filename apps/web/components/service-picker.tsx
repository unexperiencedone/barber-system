'use client';
/**
 * Picking services (decision M0-Q, the Fresha pattern): each service is a card with its time and price; a picked one
 * gets the mint outline and a tick, the rest a "+". The bottom bar shows the total, count and chair time
 * (core serviceDuration). Used by the booking's first step and by the salon page's picker sheet.
 */
import { serviceDuration, type Service } from '@barber/core';
import { cn } from '@barber/ui';
import { ArrowRight, Clock } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BookingBar, PickMark, cta, pickCard } from '@/components/kit';
import { copy } from '@/lib/copy';
import { rupees } from '@/lib/format';

export function usePicked(services: readonly Service[], initial: readonly string[]) {
  const [picked, setPicked] = useState<string[]>([...initial]);
  const chosen = services.filter((s) => picked.includes(s.id));
  return {
    picked,
    chosen,
    total: rupees(chosen.reduce((sum, s) => sum + s.pricePaise, 0)),
    meta: chosen.length
      ? `${copy.booking.items(chosen.length)} · ~${serviceDuration(chosen)} min`
      : copy.booking.pickOne,
    toggle: (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
    add: (id: string) => setPicked((p) => (p.includes(id) ? p : [...p, id])),
  };
}

export function ServiceList({
  services,
  picked,
  onToggle,
  className,
}: {
  services: readonly Service[];
  picked: readonly string[];
  onToggle: (id: string) => void;
  className?: string;
}) {
  return (
    <ul className={cn('space-y-2.5', className)} aria-label={copy.booking.available}>
      {services.map((s) => {
        const on = picked.includes(s.id);
        return (
          <li key={s.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onToggle(s.id)}
              className={cn(
                pickCard(on),
                'flex min-h-tap w-full items-center justify-between gap-3 p-4 text-left',
              )}
            >
              <span className="min-w-0 space-y-0.5">
                <span className="block truncate font-semibold">{s.name}</span>
                <span className="flex items-center gap-1 text-xs text-text-muted tabular-nums">
                  <Clock aria-hidden className="size-3.5" /> {s.baseMin} min
                </span>
                <span className="block pt-1 font-label font-bold tabular-nums">{rupees(s.pricePaise)}</span>
              </span>
              <PickMark on={on} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ServicePicker({
  services,
  initial,
  next,
}: {
  services: readonly Service[];
  initial: readonly string[];
  /** Step 2 URL without the services param, e.g. "/book/abc?step=2". */
  next: string;
}) {
  const p = usePicked(services, initial);
  return (
    <>
      <ServiceList services={services} picked={p.picked} onToggle={p.toggle} />
      <BookingBar total={p.total} meta={p.meta}>
        <Link
          href={`${next}&services=${p.picked.join(',')}`}
          aria-disabled={p.chosen.length === 0}
          className={cta}
        >
          {copy.booking.continue} <ArrowRight aria-hidden className="size-5" />
        </Link>
      </BookingBar>
    </>
  );
}
