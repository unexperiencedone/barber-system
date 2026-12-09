import { can, channels, counterView } from '@barber/core';
import { Card, SectionLabel } from '@barber/ui';
import { CommandButton, CounterActions, WalkIn } from '@/components/counter/counter-actions';
import { CalendarCheck, UserCheck } from 'lucide-react';
import { redirect } from 'next/navigation';
import { LaneTile } from '@/components/counter/lane-tile';
import { LiveRefresh } from '@/components/live-refresh';
import { CounterChimes } from '@/components/counter/chimes';
import { currentActor } from '@/lib/access';
import { staffDay } from '@/lib/data';
import { copy } from '@/lib/copy';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Counter' };

/**
 * Counter Board (X lane tiles), in chair order: one column on a phone, two on a tablet, the queue beside them on a
 * wide screen (M0-V). Actions follow the privilege list.
 */
export default async function Counter({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  const actor = (await currentActor(shopId))!;
  const now = serverNow();
  const day = await staffDay(await supabaseServer(), shopId, now);
  if (!day) redirect('/staff');
  const view = counterView(day.state, now);
  const tz = day.info.timezone;
  const showMoney = can(actor, 'cashbook.view');
  return (
    <CounterActions shopId={shopId}>
      <main
        data-surface="counter"
        className="space-y-6 p-4 pb-24 lg:p-6 xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-6 xl:space-y-0"
      >
        <LiveRefresh channels={[channels.shop(shopId)]} everyMs={15_000} />
        <CounterChimes
          channel={channels.shop(shopId)}
          names={Object.fromEntries(day.state.bookings.map((b) => [b.id, b.customerName]))}
          barbers={Object.fromEntries(day.state.barbers.map((b) => [b.id, b.name]))}
        />
        <div className="space-y-4">
          <header className="flex items-center justify-between">
            <h1 className="text-xl font-bold">{day.info.name}</h1>
            {can(actor, 'walk_in') && (
              <WalkIn services={day.state.services.map((s) => ({ id: s.id, name: s.name }))} />
            )}
          </header>

          <section className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">
            {view.lanes.map((lane, i) => (
              <LaneTile
                className="animate-rise"
                style={{ animationDelay: `${i * 60}ms` }}
                key={lane.barberId}
                lane={lane}
                timeZone={tz}
                canAct={can(actor, 'lane.act', { barberId: lane.barberId })}
                showMoney={showMoney}
              />
            ))}
          </section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6">
          {view.checkins.length > 0 && (
            <section className="space-y-2" aria-live="polite">
              <SectionLabel>{copy.staff.arrived}</SectionLabel>
              {view.checkins.map((c) => (
                <Card key={c.bookingId} className="animate-rise space-y-3 bg-warn-bg text-warn">
                  <p className="flex items-center gap-3">
                    <UserCheck aria-hidden className="size-6 shrink-0" />
                    <span className="min-w-0">
                      <strong className="block truncate text-lg">
                        {c.customerName || copy.lane.customer}
                      </strong>
                      <span className="text-sm tabular-nums">
                        {copy.staff.code(c.code)} · {clock(c.slotStart, tz)}
                      </span>
                    </span>
                  </p>
                  {can(actor, 'checkin.approve', { barberId: c.barberId }) && (
                    <span className="grid grid-cols-2 gap-2">
                      <CommandButton
                        cmd={{ type: 'reject_check_in', bookingId: c.bookingId }}
                        label={copy.staff.notHere}
                        done="Check-in declined"
                      />
                      <CommandButton
                        variant="action"
                        cmd={{ type: 'mark_arrived', bookingId: c.bookingId, override: true }}
                        label={copy.staff.approve}
                        done={`${c.customerName || copy.lane.customer} is here`}
                      />
                    </span>
                  )}
                </Card>
              ))}
            </section>
          )}
          <section className="space-y-2">
            <SectionLabel>{copy.staff.upNext}</SectionLabel>
            {view.upcoming.length === 0 ? (
              <p className="flex items-center gap-3 rounded-card border border-dashed p-4 text-text-muted">
                <CalendarCheck aria-hidden className="size-5 shrink-0" />
                {copy.staff.upNextNone}
              </p>
            ) : (
              <ol className="divide-y rounded-card border bg-surface">
                {view.upcoming.map((u) => (
                  <li key={u.bookingId} className="flex min-h-tap-counter items-center gap-3 px-4 py-2">
                    <span className="w-20 shrink-0 font-bold tabular-nums">{clock(u.start, tz)}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">{u.customerName || copy.lane.customer}</strong>
                      <span className="block truncate text-sm text-text-muted">{u.services.join(' + ')}</span>
                    </span>
                    <span className="shrink-0 rounded-pill bg-surface-high px-2.5 py-1 text-sm font-semibold">
                      {u.barberName}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </main>
    </CounterActions>
  );
}
