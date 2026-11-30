import { Button, Card, StatusBadge } from '@barber/ui';
import Link from 'next/link';
import { Placeholder } from '@/components/placeholder';
import { clock } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Bookings' };

export default async function Bookings() {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  const { data } = auth.user
    ? await db
        .from('bookings')
        .select('id, slot_start, status, code, shops(name, timezone)')
        .eq('customer_id', auth.user.id)
        .in('status', ['confirmed', 'arrived', 'in_service'])
        .order('slot_start')
    : { data: [] };
  return (
    <Placeholder title="Your bookings" milestone="Milestone 2 (history and alerts)">
      {!auth.user && (
        <Button asChild>
          <Link href="/login?as=customer&next=/bookings">Sign in</Link>
        </Button>
      )}
      {data?.map((b) => (
        <Link key={b.id} href={`/b/${b.id}`} className="block">
          <Card className="flex items-center justify-between">
            <span>
              <strong>{b.shops?.name}</strong> · code {b.code}
            </span>
            <StatusBadge tone="ok">{clock(Date.parse(b.slot_start), b.shops?.timezone)}</StatusBadge>
          </Card>
        </Link>
      ))}
    </Placeholder>
  );
}
