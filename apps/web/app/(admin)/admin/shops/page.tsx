import { Button, StatusBadge } from '@barber/ui';
import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'All shops' };

/** Super admin dashboard: every shop, active or not, with a way into each one's screens. */
export default async function AdminShops() {
  const { data: shops } = await (
    await supabaseServer()
  )
    .from('shops')
    .select('id, name, address, chairs, is_active')
    .order('name');
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">All shops</h1>
        <Button asChild variant="primary">
          <Link href="/admin/shops/new">+ Onboard a shop</Link>
        </Button>
      </header>
      <ul className="divide-y rounded-card border">
        {(shops ?? []).map((s) => (
          <li key={s.id} className="flex min-h-tap flex-wrap items-center justify-between gap-2 p-3">
            <span>
              <strong>{s.name}</strong>
              <span className="block text-sm text-text-muted">
                {s.address} · {s.chairs} chairs
              </span>
            </span>
            <span className="flex items-center gap-2">
              <StatusBadge tone={s.is_active ? 'ok' : 'neutral'}>
                {s.is_active ? 'Active' : 'Suspended'}
              </StatusBadge>
              <Link href={`/shop/${s.id}`} className="font-semibold text-primary">
                Open
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
