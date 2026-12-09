'use server';
/**
 * Booking with a 2-minute hold (architecture §5.1). Step 2 → `holdSlot` (Redis hold on one barber + start),
 * step 3 → `confirmBooking` (shop lock → core `book` re-checks feasibility → one transaction; the exclusion
 * constraint is the last guard). Times and the barber always come from core, never from the form.
 */
import { HOME } from '@/lib/routes';
import { holdBarber } from '@barber/core';
import { loadShopState } from '@barber/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { travelTo } from '@/lib/data';
import { serverNow } from '@/lib/now';
import { origin } from '@/lib/origin';
import { adminDb, holdStore } from '@/lib/server/admin';
import { commandState, runCommand } from '@/lib/server/run';
import { supabaseServer } from '@/lib/supabase/server';

const VISITOR = 'sc_vid'; // who holds a slot before they sign in (Google sign-in happens at step 3, D3)
const LOCK_MS = 5000;

async function visitorId(): Promise<string> {
  const jar = await cookies();
  const id = jar.get(VISITOR)?.value;
  if (id && /^[0-9a-f-]{36}$/.test(id)) return id;
  const fresh = crypto.randomUUID();
  jar.set(VISITOR, fresh, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 });
  return fresh;
}

type SlotPick = { shopId: string; tile: string; services: string[]; at: number };
function readPick(form: FormData): SlotPick | null {
  const shopId = String(form.get('shopId') ?? '');
  const tile = String(form.get('tile') ?? '');
  const services = String(form.get('services') ?? '')
    .split(',')
    .filter(Boolean);
  const at = Number(form.get('at'));
  return shopId && services.length && Number.isFinite(at) ? { shopId, tile, services, at } : null;
}
const stepUrl = (p: SlotPick, step: number, extra = '') =>
  `/book/${p.shopId}?tile=${encodeURIComponent(p.tile)}&step=${step}&services=${p.services.join(',')}&at=${p.at}${extra}`;

/** Step 2 → 3: hold the picked start for 2 minutes on the barber core would assign. */
export async function holdSlot(form: FormData) {
  const pick = readPick(form);
  if (!pick) redirect(HOME);
  const now = serverNow();
  const holder = await visitorId();
  const state = await commandState(pick.shopId, now);
  const known = new Set(state?.services.map((s) => s.id));
  const barberId =
    state && pick.services.every((id) => known.has(id))
      ? holdBarber(state, pick.services, pick.at, holder, now)
      : null;
  const held =
    barberId &&
    (await (
      await holdStore()
    ).acquire({ shopId: pick.shopId, barberId, slotStart: pick.at, customerId: holder }, now));
  redirect(held ? stepUrl(pick, 3, `&until=${held.expiresAt}`) : stepUrl(pick, 2, '&taken=1'));
}

/** Step 3: confirm. Signed in (Google) only; a lost race sends the customer back to pick again. */
export async function confirmBooking(form: FormData) {
  const pick = readPick(form);
  if (!pick) redirect(HOME);
  const { data: auth } = await (await supabaseServer()).auth.getUser();
  const user = auth.user;
  if (!user) redirect(stepUrl(pick, 3));

  const store = await holdStore();
  const holder = (await cookies()).get(VISITOR)?.value;
  let release: (() => Promise<void>) | null = null;
  for (let i = 0; i < 10 && !release; i++) {
    release = await store.lock(`shop:${pick.shopId}`, LOCK_MS);
    if (!release) await new Promise((r) => setTimeout(r, 150));
  }
  if (!release) redirect(stepUrl(pick, 3, '&busy=1'));

  let bookingId: string | null = null;
  try {
    const day = await loadShopState(adminDb(), pick.shopId, serverNow());
    const trip = day ? await travelTo(await origin(), day.info) : null;
    const meta = user.user_metadata as { full_name?: string; name?: string };
    const result = await runCommand(
      pick.shopId,
      {
        type: 'book',
        serviceIds: pick.services,
        slotStart: pick.at,
        customerId: user.id,
        customerName: meta.full_name ?? meta.name ?? user.email?.split('@')[0] ?? 'Customer',
        travelMin: trip?.minutes ?? null,
      },
      { userId: user.id, staff: null },
      { asHolder: holder },
    );
    if (result.ok) {
      const row = result.changes[0];
      bookingId = row && row.op === 'insert' ? row.row.id : null;
      if (holder) await store.release(holder);
    }
  } finally {
    await release();
  }
  redirect(bookingId ? `/b/${bookingId}?booked=1` : stepUrl(pick, 2, '&taken=1'));
}
