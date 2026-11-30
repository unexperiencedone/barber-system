import { Button, Card, SectionLabel } from '@barber/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { shopDay } from '@/lib/data';
import { clock, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

/** Public shop page (QR / share link). */
export default async function Shop({ params }: { params: Promise<{ shopSlug: string }> }) {
  const { shopSlug } = await params;
  const db = await supabaseServer();
  const { data: shop } = await db.from('shops').select('id').eq('slug', shopSlug).maybeSingle();
  const day = shop && (await shopDay(db, shop.id, serverNow()));
  if (!day) notFound();
  const tz = day.info.timezone;
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <header>
        <h1 className="text-2xl font-bold">{day.info.name}</h1>
        <p className="text-text-muted">{day.info.address}</p>
      </header>
      <Card>
        <p className="text-sm text-text-muted">Next free haircut</p>
        <p className="text-2xl font-extrabold tabular-nums">
          {day.slots[0] ? clock(day.slots[0].start, tz) : 'None today'}
        </p>
      </Card>
      <section className="space-y-2">
        <SectionLabel>Services</SectionLabel>
        <ul className="divide-y rounded-card border">
          {day.state.services.map((s) => (
            <li key={s.id} className="flex min-h-tap items-center justify-between px-3">
              <span>{s.name}</span>
              <span className="text-text-muted tabular-nums">
                {s.baseMin} min · {rupees(s.pricePaise)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <Button asChild variant="action" className="w-full">
        <Link href={`/book/${day.info.id}`}>Book</Link>
      </Button>
    </main>
  );
}
