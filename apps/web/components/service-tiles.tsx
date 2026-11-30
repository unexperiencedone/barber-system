import { Droplets, Scissors, Sparkles, Wand2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@barber/ui';
import { SERVICE_TILES, type TileKey } from '@/lib/settings';

const ICONS: Record<(typeof SERVICE_TILES)[number]['icon'], LucideIcon> = {
  scissors: Scissors,
  combo: Wand2,
  beard: Droplets,
  sparkles: Sparkles,
};

/** Direction A: "What would you like done today?" One tap picks the service; results below follow it. */
export function ServiceTiles({ selected }: { selected: TileKey }) {
  return (
    <ul className="grid grid-cols-4 gap-2">
      {SERVICE_TILES.map((t) => {
        const Icon = ICONS[t.icon];
        const on = t.key === selected;
        return (
          <li key={t.key}>
            <Link
              href={`/?tile=${t.key}`}
              aria-current={on ? 'true' : undefined}
              className={cn(
                'flex min-h-tap flex-col items-center gap-1 rounded-card p-2 text-center text-xs font-semibold',
                on ? 'bg-primary text-on-primary' : 'bg-surface text-text',
              )}
            >
              <Icon aria-hidden className="size-6" />
              {t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
