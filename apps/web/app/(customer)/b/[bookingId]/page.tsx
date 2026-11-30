import { channels, defaultParams } from '@barber/core';
import { Button, Card, CountdownRing, StatusBadge } from '@barber/ui';
import Link from 'next/link';
import { LiveRefresh } from '@/components/live-refresh';
import { copy } from '@/lib/copy';
import { tracker } from '@/lib/data';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Your booking' };

/** A2 tracker: countdown to leaving, delay badge, I'm here, Cancel. Every number comes from core trackerView. */
export default async function Tracker({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  const db = await supabaseServer();
  const data = await tracker(db, bookingId, serverNow());
  if (!data) {
    return (
      <main className="mx-auto max-w-md space-y-3 p-4">
        <h1 className="text-xl font-bold">Booking not found</h1>
        <p className="text-text-muted">Sign in with the account you booked with to see it.</p>
        <Button asChild>
          <Link href={`/login?as=customer&next=/b/${bookingId}`}>Sign in</Link>
        </Button>
      </main>
    );
  }
  const { view: v, info } = data;
  const tz = info.timezone;
  const window = defaultParams.leaveMarginMin + (v.booking.travelMin ?? 0) + 30; // ring = last half hour + trip
  const done = !['confirmed', 'arrived'].includes(v.booking.status);

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <LiveRefresh channels={[channels.booking(bookingId), channels.shop(info.id)]} everyMs={15_000} />
      <header>
        <p className="text-sm text-text-muted">{info.name}</p>
        <h1 className="text-xl font-bold">{v.services.join(' + ')}</h1>
        <p className="text-sm text-text-muted tabular-nums">
          {v.barberName ?? 'Any barber'} · {clock(v.effectiveStart, tz)} · code{' '}
          <strong className="text-text">{v.booking.code}</strong>
        </p>
      </header>

      {v.minutesUntilLeave !== null && !done && (
        <CountdownRing
          fraction={v.minutesUntilLeave / window}
          label={String(v.minutesUntilLeave)}
          caption={copy.minutesUntilLeave}
        />
      )}
      {v.leaveAt !== null && !done && (
        <p className="text-center tabular-nums">
          {copy.leaveBy} <strong>{clock(v.leaveAt, tz)}</strong>
        </p>
      )}

      <div className="flex justify-center">
        {v.delayMin === 0 ? (
          <StatusBadge tone="ok">{copy.onTime}</StatusBadge>
        ) : (
          <StatusBadge tone={v.action === 'choose' ? 'late' : 'warn'}>
            {copy.runningLate(v.delayMin)}
          </StatusBadge>
        )}
      </div>

      {v.action === 'choose' && !done && (
        <Card className="grid grid-cols-3 gap-2">
          <Button variant="secondary">{copy.wait}</Button>
          <Button variant="secondary" disabled={!v.shift}>
            {copy.shift}
            {v.shift && ` ${clock(v.shift.start, tz)}`}
          </Button>
          <Button variant="secondary">{copy.cancel}</Button>
        </Card>
      )}

      {/* Commands are wired in Milestone 2 (customer flow: check_in / cancel through core execute). */}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="action" disabled={done || v.booking.checkinRequestedAt !== null}>
          {copy.imHere}
        </Button>
        <Button variant="secondary" disabled={done}>
          {copy.cancel}
        </Button>
      </div>
    </main>
  );
}
