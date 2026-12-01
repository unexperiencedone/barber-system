/**
 * Process one shop for one tick (architecture §5.3): core plans, this file executes. Each command is its own
 * transaction, so one conflict (a counter tap at the same moment) only skips that command until the next tick.
 */
import {
  applyChanges as applyToState,
  channels,
  execute,
  localParts,
  planTick,
  type HoldStore,
  type Instant,
  type Live,
} from '@barber/core';
import { applyChanges, loadShopState, type Db } from '@barber/db';
import { pushMessage } from './messages';
import type { SendPush } from './push';

export interface Deps {
  db: Db;
  live: Live;
  holds: HoldStore | null;
  push: SendPush | null;
  log?: (msg: string) => void;
}

export interface ShopTickResult {
  commands: number;
  failed: number;
  pushes: number;
  chimes: number;
  closed: boolean;
}

export async function processShop(
  d: Deps,
  shop: { id: string; timezone: string },
  now: Instant,
): Promise<ShopTickResult> {
  const log = d.log ?? console.log;
  const res: ShopTickResult = { commands: 0, failed: 0, pushes: 0, chimes: 0, closed: false };
  const day = await loadShopState(d.db, shop.id, now, shop.timezone);
  if (!day) return res;
  let state = { ...day.state, holds: d.holds ? await d.holds.active(shop.id, now) : [] };
  const ends = state.shop.open.map((o) => o.end);
  const plan = planTick(state, now, {
    closingTime: ends.length ? Math.max(...ends) : null,
    keepOpen: day.info.keepOpen,
    closed: day.info.dayClosed,
  });

  const done = new Set<string>(); // bookings whose command was written (only those get a push)
  for (const cmd of plan.commands) {
    const r = execute(state, cmd, {
      now,
      actorId: null,
      source: cmd.type === 'watchdog' ? 'watchdog' : 'system',
      newId: () => crypto.randomUUID(),
    });
    const w = r.ok ? await applyChanges(d.db, shop.id, r.changes, r.events) : null;
    if (!r.ok || !w?.ok) {
      res.failed++;
      const why = !r.ok ? r.error : w && !w.ok ? `${w.error}: ${w.message}` : 'unknown';
      log(`[tick] ${day.info.name}: ${cmd.type} skipped (${why})`);
      continue;
    }
    state = applyToState(state, r.changes);
    res.commands++;
    if ('bookingId' in cmd) done.add(cmd.bookingId);
  }

  for (const p of plan.pushes) {
    if (!done.has(p.bookingId)) continue;
    await d.live.publish(channels.booking(p.bookingId), {
      type: 'alert',
      bookingId: p.bookingId,
      kind: p.notice.kind === 'leave' ? 'leave' : p.notice.kind === 'delay' ? 'delay' : 'moved',
      at: now,
    });
    if (!p.customerId || !d.push) continue;
    res.pushes += await d.push(
      p.customerId,
      pushMessage(p.notice, { bookingId: p.bookingId, shopName: day.info.name, timeZone: shop.timezone }),
    );
  }

  for (const c of plan.chimes) {
    await d.live.publish(channels.shop(shop.id), { type: 'watchdog.chime', ...c, at: now });
    res.chimes++;
  }

  if (plan.closeDay) {
    const { error } = await d.db.rpc('close_day', {
      p_shop: shop.id,
      p_date: localParts(now, shop.timezone).date,
    });
    if (error) log(`[tick] ${day.info.name}: close_day failed: ${error.message}`);
    else res.closed = true;
  }

  if (res.commands || res.closed)
    await d.live.publish(channels.shop(shop.id), { type: 'lanes.changed', shopId: shop.id, at: now });
  return res;
}
