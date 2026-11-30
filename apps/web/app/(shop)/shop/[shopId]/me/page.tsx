import { barberDayView, channels } from '@barber/core';
import { Button, Card, SectionLabel, StatusBadge } from '@barber/ui';
import { redirect } from 'next/navigation';
import { LiveRefresh } from '@/components/live-refresh';
import { copy } from '@/lib/copy';
import { currentActor } from '@/lib/access';
import { staffDay } from '@/lib/data';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'My day' };

/** Barber dashboard: my chair now, who is next, and the work I did today. No money (M0-F). */
export default async function MyDay({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  const actor = (await currentActor(shopId))!;
  if (!actor.barberId) redirect(`/shop/${shopId}`); // owners and managers have their own dashboard
  const now = serverNow();
  const day = await staffDay(await supabaseServer(), shopId, now);
  const v = day && barberDayView(day.state, actor.barberId, now);
  if (!day || !v) redirect('/staff');
  const tz = day.info.timezone;
  const s = v.lane.session;
  return (
    <main className="mx-auto max-w-md space-y-5 p-4">
      <LiveRefresh channels={[channels.shop(shopId)]} />
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {v.lane.chairNo !== null && <span className="text-text-muted">Chair {v.lane.chairNo} · </span>}
          {v.lane.name}
        </h1>
        <StatusBadge
          tone={v.lane.status === 'free' ? 'ok' : v.lane.status === 'in_chair' ? 'warn' : 'neutral'}
        >
          {copy.lane[v.lane.status === 'in_chair' ? 'inChair' : v.lane.status]}
        </StatusBadge>
      </header>

      {s && (
        <Card className="space-y-1">
          <p className="font-semibold">{s.customerName || 'Customer'}</p>
          <p className="text-sm text-text-muted">{s.services.join(' + ')}</p>
          <p className="text-3xl font-extrabold tabular-nums">{copy.lane.minLeft(s.minutesLeft)}</p>
        </Card>
      )}
      {v.lane.billingPending.map((b) => (
        <Card key={b.bookingId} className="bg-warn-bg text-warn">
          {b.customerName || 'Customer'}: payment not logged yet
        </Card>
      ))}

      {/* Wired to core commands in Milestone 1. */}
      <Button variant="secondary" size="counter" className="w-full">
        {v.lane.status === 'break' ? 'End break' : 'Take a break'}
      </Button>

      <section className="space-y-2">
        <SectionLabel>Next for me</SectionLabel>
        {v.queue.length === 0 && <p className="text-text-muted">No one waiting</p>}
        <ul className="divide-y rounded-card border">
          {v.queue.map((q) => (
            <li key={q.bookingId} className="flex min-h-tap items-center justify-between gap-2 px-3">
              <span>
                <strong>{q.customerName || 'Customer'}</strong> · {q.services.join(' + ')}
              </span>
              <span className="text-sm text-text-muted tabular-nums">{clock(q.start, tz)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <SectionLabel>My work today · {v.done.length} done</SectionLabel>
        {v.done.length === 0 && <p className="text-text-muted">Nothing finished yet today</p>}
        <ul className="divide-y rounded-card border">
          {v.done.map((d) => (
            <li key={d.bookingId} className="flex min-h-tap items-center justify-between gap-2 px-3">
              <span>
                <strong>{d.customerName || 'Customer'}</strong> · {d.services.join(' + ')}
              </span>
              <span className="text-sm text-text-muted tabular-nums">
                {d.startedAt !== null && clock(d.startedAt, tz)}
                {d.endedAt !== null && ` – ${clock(d.endedAt, tz)}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
