import { can, channels, counterView } from '@barber/core';
import { Card, SectionLabel } from '@barber/ui';
import { CommandButton, CounterActions, WalkIn } from '@/components/counter/counter-actions';
import { redirect } from 'next/navigation';
import { LaneTile } from '@/components/counter/lane-tile';
import { LiveRefresh } from '@/components/live-refresh';
import { CounterChimes } from '@/components/counter/chimes';
import { currentActor } from '@/lib/access';
import { staffDay } from '@/lib/data';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Counter' };

/** Counter Board (X lane tiles), in chair order; stacks to one column on a phone. Actions follow the privilege list. */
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
      <main data-surface="counter" className="space-y-4 p-4 pb-24">
        <LiveRefresh channels={[channels.shop(shopId)]} everyMs={15_000} />
        <CounterChimes
          channel={channels.shop(shopId)}
          names={Object.fromEntries(day.state.bookings.map((b) => [b.id, b.customerName]))}
          barbers={Object.fromEntries(day.state.barbers.map((b) => [b.id, b.name]))}
        />
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-bold">{day.info.name}</h1>
          {can(actor, 'walk_in') && (
            <WalkIn services={day.state.services.map((s) => ({ id: s.id, name: s.name }))} />
          )}
        </header>

        {view.checkins.length > 0 && (
          <section className="space-y-2" aria-live="polite">
            <SectionLabel>Says they&apos;re here</SectionLabel>
            {view.checkins.map((c) => (
              <Card
                key={c.bookingId}
                className="flex items-center justify-between gap-2 bg-warn-bg text-warn"
              >
                <span>
                  <strong>{c.customerName || 'Customer'}</strong> · code {c.code} ·{' '}
                  <span className="tabular-nums">{clock(c.slotStart, tz)}</span>
                </span>
                {can(actor, 'checkin.approve', { barberId: c.barberId }) && (
                  <span className="flex gap-2">
                    <CommandButton
                      cmd={{ type: 'reject_check_in', bookingId: c.bookingId }}
                      label="Not here"
                      done="Check-in declined"
                      variant="ghost"
                    />
                    <CommandButton
                      variant="action"
                      cmd={{ type: 'mark_arrived', bookingId: c.bookingId, override: true }}
                      label="Approve"
                      done={`${c.customerName || 'Customer'} is here`}
                    />
                  </span>
                )}
              </Card>
            ))}
          </section>
        )}

        <section className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3">
          {view.lanes.map((lane) => (
            <LaneTile
              key={lane.barberId}
              lane={lane}
              timeZone={tz}
              canAct={can(actor, 'lane.act', { barberId: lane.barberId })}
              showMoney={showMoney}
            />
          ))}
        </section>

        <section className="space-y-2">
          <SectionLabel>Up next</SectionLabel>
          <ul className="divide-y rounded-card border">
            {view.upcoming.map((u) => (
              <li
                key={u.bookingId}
                className="flex min-h-tap-counter items-center justify-between gap-2 px-3"
              >
                <span>
                  <strong>{u.customerName || 'Customer'}</strong> · {u.services.join(' + ')}
                </span>
                <span className="text-sm text-text-muted tabular-nums">
                  {u.barberName} · {clock(u.start, tz)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </CounterActions>
  );
}
