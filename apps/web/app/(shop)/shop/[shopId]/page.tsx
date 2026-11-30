import { can, counterView } from '@barber/core';
import { Button, Card, SectionLabel } from '@barber/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentActor } from '@/lib/access';
import { staffDay } from '@/lib/data';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Dashboard' };

/** Owner / manager dashboard: today at a glance, and the way into each shop screen. */
export default async function ShopDashboard({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  const actor = (await currentActor(shopId))!;
  if (actor.role === 'barber') redirect(`/shop/${shopId}/me`);
  const now = serverNow();
  const day = await staffDay(await supabaseServer(), shopId, now);
  if (!day) redirect('/staff');
  const view = counterView(day.state, now);
  const stats = [
    ['In the chair', view.lanes.filter((l) => l.status === 'in_chair').length],
    ['Waiting', view.upcoming.length],
    ['Done today', day.state.bookings.filter((b) => b.status === 'completed').length],
    ['Barbers on duty', view.lanes.filter((l) => l.status === 'in_chair' || l.status === 'free').length],
  ] as const;
  const base = `/shop/${shopId}`;
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4">
      <h1 className="text-2xl font-bold">{day.info.name}</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, n]) => (
          <Card key={label}>
            <dt className="text-sm text-text-muted">{label}</dt>
            <dd className="text-3xl font-extrabold tabular-nums">{n}</dd>
          </Card>
        ))}
      </dl>
      {view.checkins.length > 0 && (
        <Card className="bg-warn-bg text-warn">
          {view.checkins.length} waiting for check-in approval on the Counter
        </Card>
      )}
      <section className="space-y-2">
        <SectionLabel>Open</SectionLabel>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button asChild variant="action" size="counter">
            <Link href={`${base}/counter`}>Counter</Link>
          </Button>
          <Button asChild variant="secondary" size="counter">
            <Link href={`${base}/day`}>Duty</Link>
          </Button>
          {can(actor, 'cashbook.view') && (
            <Button asChild variant="secondary" size="counter">
              <Link href={`${base}/cashbook`}>Cashbook</Link>
            </Button>
          )}
          {can(actor, 'shop.settings') && (
            <Button asChild variant="secondary" size="counter">
              <Link href={`${base}/settings`}>Settings</Link>
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
