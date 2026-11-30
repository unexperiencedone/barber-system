import { StatusBadge, type StatusTone } from '@barber/ui';
import type { PinState } from '@barber/core';
import Link from 'next/link';
import { Placeholder } from '@/components/placeholder';
import { mapPins } from '@/lib/data';
import { clock, km } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Map' };

const TONE: Record<PinState, StatusTone> = { soon: 'ok', later: 'warn', none: 'neutral' };

/** Map tab skeleton: pins as a list (Google Maps lands in Milestone 2). Pin state comes from core pinState. */
export default async function MapPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const now = serverNow();
  const pins = (await mapPins(await supabaseServer(), settings.defaultLocation, now)).filter(
    (p) => !q || p.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Placeholder title="Nearby salons" milestone="Milestone 2 (map view)">
      <ul className="divide-y rounded-card border">
        {pins.map((p) => (
          <li key={p.id}>
            <Link href={`/s/${p.slug}`} className="flex min-h-tap items-center justify-between gap-2 p-3">
              <span>
                <span className="block font-semibold">{p.name}</span>
                <span className="text-sm text-text-muted">{km(p.distance_km)}</span>
              </span>
              <StatusBadge tone={TONE[p.pin]}>
                {p.next === null ? 'No slot today' : `Free ${clock(p.next, p.timezone)}`}
              </StatusBadge>
            </Link>
          </li>
        ))}
      </ul>
    </Placeholder>
  );
}
