/**
 * Run one command end to end (architecture §5.2): authorize → load the day → core `execute` → one Postgres
 * transaction → live events. A row changed by someone else in between (optimistic check) triggers one retry
 * on fresh state. Only core decides what changes; this file only moves data.
 */
import 'server-only';
import {
  channels,
  execute,
  mayRun,
  type Caller,
  type Change,
  type Command,
  type CommandError,
  type EventSource,
  type ShopState,
} from '@barber/core';
import { applyChanges, loadShopState, type WriteError } from '@barber/db';
import { serverNow } from '@/lib/now';
import { adminDb, holdStore, live } from './admin';

export type RunError = CommandError | WriteError | 'forbidden' | 'shop_not_found';
export type RunResult = { ok: true; changes: Change[]; at: number } | { ok: false; error: RunError };

/** Today's state with live holds, read with full access (ids, travel times) for core. */
export async function commandState(shopId: string, now: number): Promise<ShopState | null> {
  const day = await loadShopState(adminDb(), shopId, now);
  if (!day) return null;
  return { ...day.state, holds: await (await holdStore()).active(shopId, now) };
}

export interface RunOptions {
  source?: EventSource;
  /** The visitor id a signed-out customer held the slot with; their hold counts as the caller's own. */
  asHolder?: string;
  /** Already authorized elsewhere (a verified undo token): skip `mayRun`, still record the caller as actor. */
  preAuthorized?: boolean;
}

export async function runCommand(
  shopId: string,
  build: Command | ((state: ShopState, now: number) => Command | null),
  caller: Caller | null, // null = the system (worker-like jobs on the server)
  { source = 'button', asHolder, preAuthorized = false }: RunOptions = {},
): Promise<RunResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const now = serverNow();
    const loaded = await commandState(shopId, now);
    if (!loaded) return { ok: false, error: 'shop_not_found' };
    const state =
      asHolder && caller
        ? {
            ...loaded,
            holds: loaded.holds.map((h) =>
              h.customerId === asHolder ? { ...h, customerId: caller.userId } : h,
            ),
          }
        : loaded;
    const cmd = typeof build === 'function' ? build(state, now) : build;
    if (!cmd) return { ok: false, error: 'not_allowed' };
    if (caller && !preAuthorized && !mayRun(caller, cmd, state)) return { ok: false, error: 'forbidden' };
    const result = execute(state, cmd, {
      now,
      actorId: caller?.userId ?? null,
      source,
      newId: () => crypto.randomUUID(),
    });
    if (!result.ok) return result;
    const write = await applyChanges(adminDb(), shopId, result.changes, result.events);
    if (!write.ok) {
      if (write.error === 'conflict' && attempt === 0) continue;
      if (write.error === 'failed') console.error('[command]', cmd.type, write.message);
      return { ok: false, error: write.error };
    }
    await announce(shopId, result.changes, now);
    return { ok: true, changes: result.changes, at: result.at };
  }
  return { ok: false, error: 'conflict' };
}

/** Tell the Counter Board, map pins and every touched tracker to refetch (payloads carry ids only, T9). */
export async function announce(shopId: string, changes: readonly Change[], at: number) {
  const bookingIds = new Set(
    changes.flatMap((c) => (c.table !== 'bookings' ? [] : [c.op === 'update' ? c.id : c.row.id])),
  );
  const l = live();
  await Promise.allSettled([
    l.publish(channels.shop(shopId), { type: 'lanes.changed', shopId, at }),
    ...[...bookingIds].map((bookingId) =>
      l.publish(channels.booking(bookingId), { type: 'booking.changed', bookingId, at }),
    ),
  ]);
}
