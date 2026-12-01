import { Droplets, Scissors, Sparkles, Wand2, type LucideIcon } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@barber/ui';
import { SERVICE_TILES, type TileKey } from '@/lib/settings';

const ICONS: Record<(typeof SERVICE_TILES)[number]['icon'], LucideIcon> = {
  scissors: Scissors,
  combo: Wand2,
  beard: Droplets,
  sparkles: Sparkles,
};

/**
 * "What would you like done today?" as filter chips (Stitch C1b). One tap picks the service; results and the map
 * follow it. Null = nothing picked yet. `base` is the page the chip links to (Home or Maps).
 */
export function ServiceTiles({
  selected,
  base = '/',
  variant = 'chips',
}: {
  selected: TileKey | null;
  base?: string;
  /** Home (sketch): round buttons; Maps: a chip row over the map. */
  variant?: 'chips' | 'circles';
}) {
  if (variant === 'circles')
    return (
      <ul className="grid grid-cols-4 gap-2">
        {SERVICE_TILES.map((t) => {
          const on = t.key === selected;
          return (
            <li key={t.key}>
              <Link
                href={`${base}?tile=${t.key}`}
                scroll={false}
                aria-current={on ? 'true' : undefined}
                className="group flex flex-col items-center gap-1.5 text-center"
              >
                {/* photo per service (public/services/<key>.jpg, Pexels stand-ins); picked = mint ring */}
                <span
                  className={cn(
                    'relative block size-16 overflow-hidden rounded-pill bg-ok-bg ring-offset-2 ring-offset-bg transition-transform group-active:scale-95',
                    on ? 'shadow-glow ring-[3px] ring-primary' : 'ring-1 ring-surface-high',
                  )}
                >
                  <Image src={`/services/${t.key}.jpg`} alt="" fill sizes="64px" className="object-cover" />
                </span>
                <span
                  className={cn('font-label text-xs leading-tight font-semibold', !on && 'text-text-muted')}
                >
                  {t.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  return (
    <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
      {SERVICE_TILES.map((t) => {
        const Icon = ICONS[t.icon];
        const on = t.key === selected;
        return (
          <li key={t.key} className="shrink-0">
            <Link
              href={`${base}?tile=${t.key}`}
              aria-current={on ? 'true' : undefined}
              className={cn(
                'flex min-h-tap items-center gap-1.5 rounded-pill px-4 font-label text-sm font-semibold whitespace-nowrap transition-transform active:scale-95',
                on
                  ? 'bg-primary text-on-primary shadow-glow'
                  : 'bg-surface-high text-text-muted hover:text-text',
              )}
            >
              <Icon aria-hidden className="size-4" />
              {t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
