import { barberDayView, can, channels } from '@barber/core';
import { Button, SectionLabel } from '@barber/ui';
import { CalendarCheck, CheckCircle2, Coffee, Scissors, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CounterActions } from '@/components/counter/counter-actions';
import { LaneTile } from '@/components/counter/lane-tile';
import { redirect } from 'next/navigation';
import { LiveRefresh } from '@/components/live-refresh';
import { copy } from '@/lib/copy';
import { currentActor } from '@/lib/access';
import { staffDay } from '@/lib/data';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'My day' };

/** Barber dashboard: my chair (the Counter's card), who is next, and the work I did today. No money (M0-F, M0-V). */
export default async function MyDay({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  const actor = (await currentActor(shopId))!;
  if (!actor.barberId) redirect(`/shop/${shopId}`); // owners and managers have their own dashboard
  const now = serverNow();
  const day = await staffDay(await supabaseServer(), shopId, now);
  const v = day && barberDayView(day.state, actor.barberId, now);
  if (!day || !v) redirect('/staff');
  const tz = day.info.timezone;
  return (
    <CounterActions shopId={shopId}>
      <main className="mx-auto max-w-5xl space-y-5 p-4 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0 lg:p-6">
        <LiveRefresh channels={[channels.shop(shopId)]} />
        <div className="space-y-4">
          <LaneTile
            className="animate-rise"
            lane={v.lane}
            timeZone={tz}
            canAct={can(actor, 'lane.act', { barberId: v.lane.barberId })}
            showMoney={false}
          />
          {/* Wired to core commands in Milestone 1. */}
          <Button variant="secondary" size="counter" className="w-full">
            <Coffee aria-hidden className="size-5" />
            {v.lane.status === 'break' ? copy.staff.endBreak : copy.staff.takeBreak}
          </Button>
        </div>

        <div className="space-y-5">
          <section className="space-y-2">
            <SectionLabel>{copy.staff.nextForMe}</SectionLabel>
            {v.queue.length === 0 ? (
              <Empty icon={CalendarCheck}>{copy.lane.noOne}</Empty>
            ) : (
              <ol className="divide-y rounded-card border bg-surface">
                {v.queue.map((q, i) => (
                  <li key={q.bookingId} className="flex min-h-tap-counter items-center gap-3 px-4 py-2">
                    <span className="w-20 shrink-0 font-bold tabular-nums">{clock(q.start, tz)}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">{q.customerName || copy.lane.customer}</strong>
                      <span className="block truncate text-sm text-text-muted">{q.services.join(' + ')}</span>
                    </span>
                    {i === 0 && (
                      <span className="shrink-0 rounded-pill bg-ok-bg px-2.5 py-1 text-sm font-semibold text-ok">
                        {copy.lane.next}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="space-y-2">
            <SectionLabel>{copy.staff.myWork(v.done.length)}</SectionLabel>
            {v.done.length === 0 ? (
              <Empty icon={Scissors}>{copy.staff.noWork}</Empty>
            ) : (
              <ul className="divide-y rounded-card border bg-surface">
                {v.done.map((d) => (
                  <li key={d.bookingId} className="flex min-h-tap items-center gap-3 px-4 py-2">
                    <CheckCircle2 aria-hidden className="size-5 shrink-0 text-ok" />
                    <span className="min-w-0 flex-1">
                      <strong>{d.customerName || copy.lane.customer}</strong>
                      <span className="text-text-muted"> · {d.services.join(' + ')}</span>
                    </span>
                    <span className="shrink-0 text-sm text-text-muted tabular-nums">
                      {d.startedAt !== null && clock(d.startedAt, tz)}
                      {d.endedAt !== null && ` – ${clock(d.endedAt, tz)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </CounterActions>
  );
}

function Empty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 rounded-card border border-dashed p-4 text-text-muted">
      <Icon aria-hidden className="size-5 shrink-0" />
      {children}
    </p>
  );
}
