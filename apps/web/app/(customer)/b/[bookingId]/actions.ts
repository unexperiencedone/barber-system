'use server';
/** Customer commands on their own booking (D5, M0-A): I'm here, Cancel, Shift, Add service, I'm on my way. */
import { assignBarber, channels, trackerView, without, type Command, type ShopState } from '@barber/core';
import { loadShopState } from '@barber/db';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { serverNow } from '@/lib/now';
import { adminDb, live } from '@/lib/server/admin';
import { runCommand } from '@/lib/server/run';
import { supabaseServer } from '@/lib/supabase/server';

/** The signed-in customer and the shop of their booking (RLS: they can only read their own). */
async function owner(bookingId: string) {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect(`/login?as=customer&next=/b/${bookingId}`);
  const { data } = await db.from('bookings').select('shop_id').eq('id', bookingId).maybeSingle();
  if (!data) redirect('/bookings');
  return { userId: auth.user.id, shopId: data.shop_id };
}

async function run(bookingId: string, build: Command | ((s: ShopState, now: number) => Command | null)) {
  const { userId, shopId } = await owner(bookingId);
  const r = await runCommand(shopId, build, { userId, staff: null });
  if (!r.ok) redirect(`/b/${bookingId}?error=${r.error}`);
  refresh();
}

export async function checkIn(bookingId: string) {
  await run(bookingId, { type: 'check_in', bookingId });
}

export async function cancelBooking(bookingId: string) {
  await run(bookingId, { type: 'cancel', bookingId });
}

/** Shift: the slot core offers right now (closest to the original time), on the barber core would assign. */
export async function acceptShift(bookingId: string) {
  await run(bookingId, (s, now) => {
    const slot = trackerView(s, bookingId, now)?.shift;
    if (!slot) return null;
    return {
      type: 'move',
      bookingId,
      barberId: assignBarber(without(s, bookingId), slot, now),
      slotStart: slot.start,
      reason: 'shift',
    };
  });
}

/** "+ Add service" before the start (core add_service fit mode: it must fit without moving anyone). */
export async function addService(
  bookingId: string,
  serviceId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, shopId } = await owner(bookingId);
  const r = await runCommand(
    shopId,
    { type: 'add_service', bookingId, serviceId, fit: true },
    { userId, staff: null },
  );
  if (r.ok) refresh();
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

/**
 * "I'm on my way" once the leave time has passed: chimes the counter. Informational only: the late rule (moved once
 * at EffectiveStart + 15, then no-show) is unchanged. Sent at most once per booking.
 */
export async function onMyWay(bookingId: string) {
  const { userId, shopId } = await owner(bookingId);
  const db = adminDb();
  const { count } = await db
    .from('booking_events')
    .select('id', { count: 'exact', head: true })
    .eq('booking_id', bookingId)
    .eq('command', 'on_my_way');
  if (count) return refresh();
  const now = serverNow();
  const day = await loadShopState(db, shopId, now);
  const view = day && trackerView(day.state, bookingId, now);
  if (!view || view.leaveAt === null || now < view.leaveAt) redirect(`/b/${bookingId}?error=too_early`);
  const r = await runCommand(shopId, { type: 'on_my_way', bookingId }, { userId, staff: null });
  if (!r.ok) redirect(`/b/${bookingId}?error=${r.error}`);
  await live().publish(channels.shop(shopId), {
    type: 'customer.on_way',
    bookingId,
    customerName: view.booking.customerName,
    etaMin: view.booking.travelMin,
    at: now,
  });
  refresh();
}
