'use client';
/**
 * Salon page rate list + Book (user's sketch, 1 Dec 2026). Book, or tapping a service in the rate list, opens a
 * sheet to pick services (what the customer picked on Home is already ticked); "See times" goes on to the time step.
 * One path for every booking: services → time → confirm.
 */
import type { Service } from '@barber/core';
import { ArrowRight, Clock, X } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { Dock, cta } from '@/components/kit';
import { ServiceList, usePicked } from '@/components/service-picker';
import { copy } from '@/lib/copy';
import { rupees } from '@/lib/format';

export function ShopBooking({
  services,
  initial,
  next,
}: {
  services: readonly Service[];
  initial: readonly string[];
  /** Time step URL without the services param, e.g. "/book/abc?tile=haircut&step=2". */
  next: string;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const p = usePicked(services, initial);
  const open = (id?: string) => {
    if (id) p.add(id);
    sheet.current?.showModal();
  };

  return (
    <>
      <section className="space-y-2" aria-labelledby="rate-list">
        <div className="flex items-end justify-between gap-2 px-1">
          <h2 id="rate-list" className="text-lg font-bold">
            {copy.shop.rateList}
          </h2>
          <span className="text-xs text-text-muted">{copy.shop.rateTap}</span>
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-card bg-surface shadow-card">
          {services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => open(s.id)}
                aria-label={copy.shop.add(s.name)}
                className="flex min-h-tap w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-surface-low"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="flex items-center gap-1 text-xs text-text-muted tabular-nums">
                    <Clock aria-hidden className="size-3" /> {s.baseMin} min
                  </span>
                </span>
                <span className="font-label font-bold tabular-nums">{rupees(s.pricePaise)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Dock>
        <button type="button" onClick={() => open()} className={`${cta} w-full`}>
          {copy.shop.book} <ArrowRight aria-hidden className="size-5" />
        </button>
      </Dock>

      <dialog
        ref={sheet}
        aria-labelledby="pick-title"
        onClick={(e) => e.target === sheet.current && sheet.current.close()} // tap outside closes
        className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-md rounded-t-hero bg-surface p-0 text-text shadow-sheet backdrop:bg-board/50 lg:my-auto lg:max-w-lg lg:rounded-hero"
      >
        <div className="space-y-3 p-4 pb-2">
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-pill bg-surface-high lg:hidden" />
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id="pick-title" className="text-xl font-bold">
                {copy.shop.pickTitle}
              </h2>
              <p className="text-sm text-text-muted">{copy.shop.pickHint}</p>
            </div>
            <button
              type="button"
              onClick={() => sheet.current?.close()}
              aria-label={copy.shop.close}
              className="-mt-1 -mr-2 flex size-tap shrink-0 items-center justify-center rounded-pill hover:bg-surface-high"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <ServiceList
            services={services}
            picked={p.picked}
            onToggle={p.toggle}
            className="-mx-1 max-h-[45dvh] overflow-y-auto px-1 py-1"
          />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <p className="text-2xl leading-tight font-bold tabular-nums">{p.total}</p>
            <p className="truncate text-xs text-text-muted tabular-nums">{p.meta}</p>
          </div>
          <Link
            href={`${next}&services=${p.picked.join(',')}`}
            aria-disabled={p.chosen.length === 0}
            className={cta}
          >
            {copy.booking.seeTimes} <ArrowRight aria-hidden className="size-5" />
          </Link>
        </div>
      </dialog>
    </>
  );
}
