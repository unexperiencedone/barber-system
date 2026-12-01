'use client';

import { serviceDuration, type Service } from '@barber/core';
import { cn } from '@barber/ui';
import { ArrowRight, Check, Clock, Timer } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Dock, Label } from '@/components/kit';
import { copy } from '@/lib/copy';
import { rupees } from '@/lib/format';

/** C3 checklist (Stitch layout): tick services, the drawer shows total and chair time (core serviceDuration). */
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
  const [picked, setPicked] = useState<string[]>([...initial]);
  const chosen = services.filter((s) => picked.includes(s.id));
  const total = chosen.reduce((sum, s) => sum + s.pricePaise, 0);
  const minutes = chosen.length ? serviceDuration(chosen) : 0;
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <>
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xl font-semibold">{copy.booking.available}</h2>
        <span className="font-label text-sm font-medium text-primary">
          {copy.booking.selected(chosen.length)}
        </span>
      </div>
      <ul className="space-y-2" aria-label={copy.booking.available}>
        {services.map((s) => {
          const on = picked.includes(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(s.id)}
                className={cn(
                  'flex min-h-tap w-full items-center justify-between gap-3 rounded-card p-4 text-left shadow-card transition-colors',
                  on ? 'bg-ok-bg' : 'bg-surface',
                )}
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-[6px] transition-colors',
                      on ? 'bg-primary text-on-primary' : 'bg-surface-high text-transparent',
                    )}
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className="flex items-center gap-1 text-xs text-text-muted tabular-nums">
                      <Clock aria-hidden className="size-3.5" /> {s.baseMin} min
                    </span>
                  </span>
                </span>
                <span className="shrink-0 font-label font-bold tabular-nums">{rupees(s.pricePaise)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Dock className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tabular-nums">{rupees(total)}</span>
            <Label>{copy.booking.total}</Label>
          </p>
          <p className="flex items-center gap-1.5 font-label text-xs text-text-muted tabular-nums">
            <Timer aria-hidden className="size-4 text-primary" /> ~{minutes} min
          </p>
        </div>
        <Link
          href={`${next}&services=${picked.join(',')}`}
          aria-disabled={chosen.length === 0}
          className={cn(
            'flex min-h-tap shrink-0 items-center gap-2 rounded-md bg-primary px-6 font-bold text-on-primary shadow-glow active:scale-95',
            chosen.length === 0 && 'pointer-events-none opacity-50',
          )}
        >
          {copy.booking.seeTimes} <ArrowRight aria-hidden className="size-5" />
        </Link>
      </Dock>
    </>
  );
}
