import type { Booking, TrackerView } from '@barber/core';
import { notFound } from 'next/navigation';
import { JourneyBar } from '@/components/journey-bar';
import { serverNow } from '@/lib/now';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Journey bar' }; // never in search (M0-X)

const MIN = 60_000;
const info = {
  name: 'Style Point Unisex Salon',
  photos: ['/shops/royal-hair.jpg'],
  timezone: 'Asia/Kolkata',
};

/** A made-up booking `start` minutes from now (core shapes, fake data; this page never reads the database). */
function view(now: number, o: { start: number; late?: number; status?: Booking['status'] }): TrackerView {
  const slotStart = now + o.start * MIN;
  const eff = slotStart + (o.late ?? 0) * MIN;
  const travelMin = 6;
  const leaveAt = eff - (travelMin + 3) * MIN;
  const booking: Booking = {
    id: 'demo',
    shopId: 'demo',
    code: 'K7Q',
    customerId: null,
    customerName: 'You',
    barberId: 'raju',
    anyBarber: false,
    source: 'app',
    status: o.status ?? 'confirmed',
    slotStart,
    plannedEnd: slotStart + 35 * MIN,
    expectedEnd: slotStart + 35 * MIN,
    items: [],
    totalPaise: 25_000,
    billingPending: false,
    paymentMissing: false,
    checkinRequestedAt: null,
    arrivedAt: null,
    startedAt: null,
    endedAt: null,
    extensions: 0,
    watchdogAckedAt: null,
    lateMoves: 0,
    travelMin,
    lastNotifiedDelayMin: 0,
    delayAlertsSent: 0,
    leaveReminderSentAt: null,
  };
  return {
    booking,
    services: ['Haircut', 'Beard'],
    barberName: 'Raju',
    effectiveStart: eff,
    delayMin: o.late ?? 0,
    action: 'none',
    leaveAt,
    minutesUntilLeave: Math.max(0, Math.ceil((leaveAt - now) / MIN)),
    arriveAt: leaveAt + travelMin * MIN,
    doneAt: eff + 35 * MIN,
    lateMoveAt: eff + 10 * MIN,
    shift: null,
    queue: { inChair: 2, ahead: 1 },
  };
}

/** The laptop journey bar (M0-S) in its main states, on a map-coloured page. Dev only. */
export default function Journey() {
  if (process.env.NODE_ENV === 'production') notFound();
  const now = serverNow();
  const states = [
    { title: 'Booked, leave in 12 min', v: view(now, { start: 21 }) },
    { title: 'On the way, shop 10 min late', v: view(now, { start: -3, late: 10 }) },
    { title: 'In the chair', v: view(now, { start: -15, status: 'in_service' }) },
  ];
  return (
    <main className="min-h-dvh space-y-8 bg-map-land p-8">
      {states.map((s) => (
        <section key={s.title} className="mx-auto max-w-4xl space-y-2">
          <h2 className="font-label text-xs font-bold tracking-wider text-text-muted uppercase">{s.title}</h2>
          <JourneyBar view={s.v} info={info} now={now} />
        </section>
      ))}
    </main>
  );
}
