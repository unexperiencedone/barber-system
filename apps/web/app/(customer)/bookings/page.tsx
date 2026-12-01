import { CalendarClock, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Pill } from '@/components/kit';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';
import { clock } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Bookings' };

/** Bookings tab: upcoming bookings as cards; each opens its tracker. History and alerts land in Milestone 2. */
export default async function Bookings() {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  const { data } = auth.user
    ? await db
        .from('bookings')
        .select('id, slot_start, status, code, shops(name, timezone, photos)')
        .eq('customer_id', auth.user.id)
        .in('status', ['confirmed', 'arrived', 'in_service'])
        .order('slot_start')
    : { data: [] };
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-2xl font-extrabold">{copy.bookings.title}</h1>
      {!auth.user && (
        <Link
          href="/login?as=customer&next=/bookings"
          className="flex min-h-tap items-center justify-center rounded-md bg-primary font-bold text-on-primary shadow-glow"
        >
          {copy.bookings.signIn}
        </Link>
      )}
      {auth.user && !data?.length && (
        <section className="space-y-2 rounded-card bg-surface-low p-6 text-center">
          <CalendarClock aria-hidden className="mx-auto size-8 text-primary" />
          <p className="font-semibold">{copy.bookings.empty}</p>
          <p className="text-sm text-text-muted">{copy.bookings.emptyHint}</p>
        </section>
      )}
      <ul className="space-y-2">
        {data?.map((b) => (
          <li key={b.id}>
            <Link
              href={`/b/${b.id}`}
              className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-card"
            >
              <ShopPhoto photos={b.shops?.photos ?? []} alt="" sizes="56px" className="size-14 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{b.shops?.name}</span>
                <span className="font-label text-xs text-text-muted">
                  {copy.live.token} #{b.code}
                </span>
              </span>
              <Pill tone="live" className="tabular-nums">
                {clock(Date.parse(b.slot_start), b.shops?.timezone)}
              </Pill>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
