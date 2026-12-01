'use server';
/**
 * Counter Board taps (architecture §5.2). Every tap is a core command: `mayRun` checks the privilege list for this
 * person (M0-F), core validates it, one transaction writes it. Each success returns a signed Undo token (5 s).
 */
import type { Command, ShopState } from '@barber/core';
import { refresh } from 'next/cache';
import { actorFor } from '@/lib/access';
import { runCommand, type RunError } from '@/lib/server/run';
import { readUndoToken, undoToken } from '@/lib/server/undo';
import { supabaseServer } from '@/lib/supabase/server';

export type CounterResult = { ok: true; undo: string } | { ok: false; error: RunError };

const COUNTER: ReadonlySet<Command['type']> = new Set([
  'set_status',
  'mark_arrived',
  'reject_check_in',
  'start',
  'add_service',
  'walk_in',
  'free_chair',
  'complete',
  'ack_overrun',
  'cancel',
  'mark_no_show',
  'move',
]);

async function staff(shopId: string) {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  const actor = data.user && (await actorFor(db, shopId));
  return data.user && actor ? { userId: data.user.id, staff: actor } : null;
}

export async function counterCommand(shopId: string, cmd: Command): Promise<CounterResult> {
  const caller = await staff(shopId);
  if (!caller || !COUNTER.has(cmd.type)) return { ok: false, error: 'forbidden' };
  // a barber's walk-in always goes into their own lane (M0-F)
  const build = (s: ShopState): Command =>
    cmd.type === 'walk_in' && caller.staff.role === 'barber' && !cmd.barberId && caller.staff.barberId
      ? { ...cmd, barberId: caller.staff.barberId }
      : (void s, cmd);
  const r = await runCommand(shopId, build, caller);
  if (!r.ok) return r;
  refresh();
  return { ok: true, undo: undoToken({ shopId, userId: caller.userId, changes: r.changes, at: r.at }) };
}

export async function undoCommand(token: string): Promise<{ ok: boolean; error?: RunError }> {
  const p = readUndoToken(token);
  const caller = p && (await staff(p.shopId));
  if (!p || !caller || caller.userId !== p.userId) return { ok: false, error: 'forbidden' };
  const r = await runCommand(p.shopId, { type: 'undo', changes: p.changes, at: p.at }, caller, {
    preAuthorized: true,
  });
  if (r.ok) refresh();
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
