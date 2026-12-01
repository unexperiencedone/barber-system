/**
 * Persist a core command result (T16): core's `Change[]` + events → one `apply_changes` transaction.
 * Pure mapping (camelCase + epoch ms → snake_case + ISO) is separate from the call, so it is unit-testable.
 */
import type { BookingEvent, Change } from '@barber/core';
import type { Db } from './client';
import type { Json } from './database.types';

/** Fields that hold instants (epoch ms in core, timestamptz in Postgres). */
const TIME_KEYS = new Set([
  'slotStart',
  'plannedEnd',
  'expectedEnd',
  'checkinRequestedAt',
  'arrivedAt',
  'startedAt',
  'endedAt',
  'watchdogAckedAt',
  'leaveReminderSentAt',
  'loggedAt',
  'startsAt',
  'endsAt',
  'at',
]);

const snake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

/** One core row (or partial row) as Postgres columns. Nested `items` become booking_items rows. */
export function toRow(o: Record<string, unknown>): Record<string, Json> {
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => {
      if (k === 'items' && Array.isArray(v))
        return ['items', v.map((i) => toRow(i as Record<string, unknown>))];
      if (TIME_KEYS.has(k) && typeof v === 'number') return [snake(k), new Date(v).toISOString()];
      return [snake(k), (v ?? null) as Json];
    }),
  );
}

export function toDbChange(ch: Change): Json {
  return ch.op === 'update'
    ? { table: ch.table, op: ch.op, id: ch.id, before: toRow(ch.before), after: toRow(ch.after) }
    : { table: ch.table, op: ch.op, row: toRow(ch.row as unknown as Record<string, unknown>) };
}

export type WriteError = 'conflict' | 'slot_taken' | 'failed';

/** Write one command result. `conflict` = a row changed since it was read; `slot_taken` = double booking (23P01). */
export async function applyChanges(
  db: Db,
  shopId: string,
  changes: readonly Change[],
  events: readonly BookingEvent[],
): Promise<{ ok: true } | { ok: false; error: WriteError; message: string }> {
  if (!changes.length && !events.length) return { ok: true };
  const { error } = await db.rpc('apply_changes', {
    p_shop: shopId,
    p_changes: changes.map(toDbChange),
    p_events: events.map((e) => toRow({ ...e })),
  });
  if (!error) return { ok: true };
  const kind: WriteError =
    error.code === '40001' ? 'conflict' : error.code === '23P01' ? 'slot_taken' : 'failed';
  return { ok: false, error: kind, message: error.message };
}
