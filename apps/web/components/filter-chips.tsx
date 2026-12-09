import { HOME } from '@/lib/routes';
import { cn } from '@barber/ui';
import { Check, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { copy } from '@/lib/copy';

/**
 * Quick filters under the service circles (decision M0-Q, Zomato / Swiggy pattern): each chip is a link that toggles
 * itself in `?f=`, so filtering works without JavaScript and survives a refresh or a shared link.
 */
export const FILTERS = ['open', 'near', 'cheap', 'top'] as const;
export type Filter = (typeof FILTERS)[number];

export const NEAR_KM = 2;
export const CHEAP_PAISE = 200_00;
export const TOP_RATING = 4.5;

export function parseFilters(f: string | undefined): Set<Filter> {
  return new Set((f ?? '').split(',').filter((x): x is Filter => (FILTERS as readonly string[]).includes(x)));
}

/** Does a salon pass the chosen filters? Unknown values (no price, no rating) don't pass a filter on them. */
export function passes(
  on: Set<Filter>,
  s: { open: boolean; distanceKm: number; pricePaise: number | null; rating: number | null },
) {
  return (
    (!on.has('open') || s.open) &&
    (!on.has('near') || s.distanceKm <= NEAR_KM) &&
    (!on.has('cheap') || (s.pricePaise !== null && s.pricePaise <= CHEAP_PAISE)) &&
    (!on.has('top') || (s.rating !== null && s.rating >= TOP_RATING))
  );
}

export function FilterChips({ tile, on }: { tile: string; on: Set<Filter> }) {
  const href = (f: Filter) => {
    const next = new Set(on);
    if (next.has(f)) next.delete(f);
    else next.add(f);
    const list = FILTERS.filter((x) => next.has(x)).join(',');
    return `${HOME}?tile=${tile}${list ? `&f=${list}` : ''}`;
  };
  return (
    <nav aria-label={copy.filters.label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      <span className="flex shrink-0 items-center gap-1.5 rounded-pill px-1 text-xs font-semibold text-text-muted">
        <SlidersHorizontal aria-hidden className="size-4" />
      </span>
      {FILTERS.map((f) => {
        const active = on.has(f);
        return (
          <Link
            key={f}
            href={href(f)}
            scroll={false}
            aria-pressed={active}
            className={cn(
              'flex min-h-9 shrink-0 items-center gap-1 rounded-pill px-3.5 text-sm font-semibold transition-colors duration-200',
              active
                ? 'bg-ok-bg text-primary ring-2 ring-primary ring-inset'
                : 'bg-surface text-text ring-1 ring-border ring-inset',
            )}
          >
            {active && <Check aria-hidden className="size-3.5 animate-pop" strokeWidth={3} />}
            {copy.filters[f]}
          </Link>
        );
      })}
    </nav>
  );
}
