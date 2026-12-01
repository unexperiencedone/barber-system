'use server';
/** Save / drop this browser's Web Push subscription on the signed-in profile (RLS: own row only). */
import { supabaseServer } from '@/lib/supabase/server';

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
const MAX = 5; // phones + laptops per person; the oldest goes first

function valid(s: unknown): s is Sub {
  const x = s as Sub;
  return (
    typeof x?.endpoint === 'string' &&
    x.endpoint.startsWith('https://') &&
    x.endpoint.length < 1000 &&
    typeof x.keys?.p256dh === 'string' &&
    typeof x.keys?.auth === 'string'
  );
}

async function edit(fn: (subs: Sub[]) => Sub[]): Promise<boolean> {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return false;
  const { data } = await db
    .from('profiles')
    .select('push_subscriptions')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (!data) return false;
  const subs = fn((data.push_subscriptions ?? []) as unknown as Sub[]);
  const { error } = await db
    .from('profiles')
    .update({ push_subscriptions: subs as never })
    .eq('id', auth.user.id);
  return !error;
}

export async function savePush(sub: unknown): Promise<boolean> {
  if (!valid(sub)) return false;
  const clean: Sub = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
  return edit((subs) => [...subs.filter((s) => s.endpoint !== clean.endpoint), clean].slice(-MAX));
}

export async function dropPush(endpoint: string): Promise<boolean> {
  return edit((subs) => subs.filter((s) => s.endpoint !== endpoint));
}
