import type { Service } from '@barber/core';
import { cn } from '@barber/ui';
import Link from 'next/link';
import { copy } from '@/lib/copy';
import { rupees } from '@/lib/format';

/** "Today's rates": the shop's painted rate board as a dark 2×2 grid (Stitch Home). Picked services glow. */
export function RatesBoard({
  services,
  href,
  picked = [],
}: {
  services: readonly Service[];
  href: string;
  picked?: readonly string[];
}) {
  return (
    <section className="rounded-hero bg-board p-4 text-on-board shadow-float" aria-labelledby="rates">
      <div className="mb-3.5 flex items-center justify-between">
        <h2
          id="rates"
          className="flex items-center gap-2 font-label text-xs font-bold tracking-wide uppercase"
        >
          <span aria-hidden className="h-4 w-1.5 rounded-pill bg-board-accent" />
          {copy.rates.title}
        </h2>
        <Link
          href={href}
          className="flex min-h-tap items-center rounded-pill px-3 text-xs font-bold text-board-accent"
        >
          <span className="rounded-pill border border-board-accent/30 px-2.5 py-0.5">
            {copy.rates.all(services.length)}
          </span>
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-2.5">
        {services.slice(0, 4).map((s) => {
          const on = picked.includes(s.name);
          return (
            <li
              key={s.id}
              className={cn(
                'flex items-center justify-between gap-2 rounded-md border p-3 text-sm',
                on ? 'border-board-accent/50 bg-board-soft font-bold' : 'border-board-soft bg-board-soft/70',
              )}
            >
              <span className="truncate">{s.name}</span>
              <span className="font-label font-bold text-board-accent tabular-nums">
                {rupees(s.pricePaise)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
