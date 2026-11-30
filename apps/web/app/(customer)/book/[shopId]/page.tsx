import { Button, SectionLabel } from '@barber/ui';
import { notFound } from 'next/navigation';
import { GoogleSignIn } from '@/components/sign-in';
import { ServiceTiles } from '@/components/service-tiles';
import { copy } from '@/lib/copy';
import { isTile, shopDay } from '@/lib/data';
import { clock, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { DEFAULT_TILE } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Book' };

/** Booking skeleton: real slots from core findSlots; hold + confirm land in Milestone 2. Google sign-in only here (D3). */
export default async function Book({
  params,
  searchParams,
}: {
  params: Promise<{ shopId: string }>;
  searchParams: Promise<{ tile?: string }>;
}) {
  const [{ shopId }, { tile: asked }] = await Promise.all([params, searchParams]);
  const tile = isTile(asked) ? asked : DEFAULT_TILE;
  const db = await supabaseServer();
  const [day, { data: auth }] = await Promise.all([
    shopDay(db, shopId, serverNow(), tile),
    db.auth.getUser(),
  ]);
  if (!day) notFound();
  const tz = day.info.timezone;
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-xl font-bold">{day.info.name}</h1>
      <ServiceTiles selected={tile} />
      {day.durationMin !== null ? (
        <p className="text-text-muted tabular-nums">
          {day.durationMin} min · {rupees(day.pricePaise)}
        </p>
      ) : (
        <p className="text-text-muted">This salon doesn&apos;t offer that.</p>
      )}
      <section className="space-y-2">
        <SectionLabel>Today</SectionLabel>
        <ul className="grid grid-cols-3 gap-2">
          {day.slots.slice(0, 18).map((s) => (
            <li key={s.start}>
              <Button variant="secondary" className="w-full tabular-nums" disabled>
                {clock(s.start, tz)}
              </Button>
            </li>
          ))}
        </ul>
        {day.slots.length === 0 && <p className="text-text-muted">{copy.noSlots}</p>}
      </section>
      {!auth.user && (
        <section className="space-y-2">
          <p className="text-sm text-text-muted">{copy.signInToBook}</p>
          <GoogleSignIn next={`/book/${shopId}?tile=${tile}`} />
        </section>
      )}
    </main>
  );
}
