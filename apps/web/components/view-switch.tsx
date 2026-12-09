import { HOME } from '@/lib/routes';
import { cn } from '@barber/ui';
import { List, Map as MapIcon } from 'lucide-react';
import Link from 'next/link';
import { copy } from '@/lib/copy';

/**
 * Fastest + nearest as a list (Home) or a map (/map), decision M0-O: the map is a view of the same salons, not a tab.
 * Two links styled as one segmented control; the service stays picked across both.
 */
export function ViewSwitch({ view, tile }: { view: 'list' | 'map'; tile: string }) {
  const item = (on: boolean) =>
    cn(
      'flex min-h-9 items-center gap-1.5 rounded-pill px-3 font-label text-xs font-bold transition-colors',
      on ? 'bg-surface text-text shadow-card' : 'text-text-muted hover:text-text',
    );
  return (
    <nav aria-label={copy.home.view} className="flex rounded-pill bg-surface-high p-1">
      <Link
        href={`${HOME}?tile=${tile}`}
        aria-current={view === 'list' ? 'page' : undefined}
        className={item(view === 'list')}
      >
        <List aria-hidden className="size-4" /> {copy.home.list}
      </Link>
      <Link
        href={`/map?tile=${tile}`}
        aria-current={view === 'map' ? 'page' : undefined}
        className={item(view === 'map')}
      >
        <MapIcon aria-hidden className="size-4" /> {copy.home.map}
      </Link>
    </nav>
  );
}
