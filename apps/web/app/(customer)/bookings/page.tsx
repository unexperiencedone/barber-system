import { CalendarClock, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Label, Pill } from '@/components/kit';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { clock, rupees } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase/server';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Bookings' }; // never in search (M0-X)

type Status = 'confirmed' | 'arrived' | 'in_service' | 'completed' | 'cancelled' | 'no_show';
const NOW: Status[] = ['arrived', 'in_service'];
const UPCOMING: Status[] = ['confirmed'];
const PAST: Status[] = ['completed', 'cancelled', 'no_show'];
const PAST_SHOWN = 30;
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

type Row = {
  id: string;
  slot_start: string;
  status: Status;
  code: string;
  total_paise: number;
  shops: { name: string; timezone: string; photos: string[] } | null;
};

/**
 * Bookings tab (user's sketch, 1 Dec 2026): Now (checked in / in the chair), Upcoming (booked, not there yet) and
 * Past (done, cancelled, missed). Every row opens the booking: the live tracker, or the details screen once finished.
 */
export default async function Bookings() {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  const sel = 'id, slot_start, status, code, total_paise, shops(name, timezone, photos)';
  const [active, past] = auth.user
    ? await Promise.all([
        db
          .from('bookings')
          .select(sel)
          .eq('customer_id', auth.user.id)
          .in('status', [...NOW, ...UPCOMING])
          .order('slot_start'),
        db
          .from('bookings')
          .select(sel)
          .eq('customer_id', auth.user.id)
          .in('status', PAST)
          .order('slot_start', { ascending: false })
          .limit(PAST_SHOWN),
      ])
    : [{ data: [] }, { data: [] }];
  const rows = (active.data ?? []) as Row[];
  const now = rows.filter((b) => NOW.includes(b.status));
  const upcoming = rows.filter((b) => UPCOMING.includes(b.status));
  const done = (past.data ?? []) as Row[];

  return (
    <main className="mx-auto max-w-md space-y-6 p-4 lg:max-w-3xl lg:px-6 lg:py-8">
      <h1 className="text-2xl font-extrabold">{copy.bookings.title}</h1>
      {!auth.user && (
        <Link
          href="/login?as=customer&next=/bookings"
          className="flex min-h-tap items-center justify-center rounded-md bg-primary font-bold text-on-primary shadow-glow"
        >
          {copy.bookings.signIn}
        </Link>
      )}
      {auth.user && rows.length + done.length === 0 && (
        <section className="space-y-2 rounded-card bg-surface-low p-6 text-center">
          <CalendarClock aria-hidden className="mx-auto size-8 text-primary" />
          <p className="font-semibold">{copy.bookings.empty}</p>
          <p className="text-sm text-text-muted">{copy.bookings.emptyHint}</p>
        </section>
      )}

      {now.length > 0 && (
        <Group label={copy.bookings.now}>
          {now.map((b) => (
            <BookingRow key={b.id} b={b} highlight>
              <Pill tone="primary">{copy.bookings.nowStatus[b.status]}</Pill>
            </BookingRow>
          ))}
        </Group>
      )}

      {auth.user && rows.length + done.length > 0 && (
        <Group label={copy.bookings.upcoming}>
          {upcoming.length === 0 ? (
            <p className="rounded-card bg-surface-low p-4 text-sm text-text-muted">
              {copy.bookings.noUpcoming}
            </p>
          ) : (
            upcoming.map((b) => (
              <BookingRow key={b.id} b={b}>
                <Pill tone="live" className="tabular-nums">
                  {clock(Date.parse(b.slot_start), b.shops?.timezone)}
                </Pill>
              </BookingRow>
            ))
          )}
        </Group>
      )}

      {done.length > 0 && (
        <Group label={copy.bookings.past}>
          {done.map((b) => (
            <BookingRow key={b.id} b={b} muted>
              <span className="text-right">
                <span className="block font-label text-sm font-bold tabular-nums">
                  {rupees(b.total_paise)}
                </span>
                <span className="block text-xs text-text-muted">
                  {b.status === 'completed'
                    ? dayFmt.format(Date.parse(b.slot_start))
                    : copy.past.status[b.status]}
                </span>
              </span>
            </BookingRow>
          ))}
        </Group>
      )}
    </main>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <Label className="px-1">{label}</Label>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

function BookingRow({
  b,
  children,
  highlight = false,
  muted = false,
}: {
  b: Row;
  children: ReactNode;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/b/${b.id}`}
        className={
          highlight
            ? 'flex items-center gap-3 rounded-card bg-mint p-3 shadow-card ring-2 ring-primary/30'
            : 'flex items-center gap-3 rounded-card bg-surface p-3 shadow-card'
        }
      >
        <ShopPhoto
          photos={b.shops?.photos ?? []}
          alt=""
          sizes="56px"
          className={muted ? 'size-12 shrink-0 grayscale-[40%]' : 'size-14 shrink-0'}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{b.shops?.name}</span>
          <span className="font-label text-xs text-text-muted">
            {copy.live.token} #{b.code}
          </span>
        </span>
        {children}
        <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
      </Link>
    </li>
  );
}
