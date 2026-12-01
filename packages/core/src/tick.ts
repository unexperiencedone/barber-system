/**
 * One worker tick for one shop (architecture §5.3), as a pure plan. The worker loads the day, asks for the plan,
 * executes each command through `execute` + one transaction, sends the pushes and rings the chimes.
 *
 * Order matters and follows §5.3: watchdog → reassign (predict) → late moves / no-shows → alerts → auto-close.
 */
import { alertsDue, type Alert } from './alerts';
import { lateAction, lateReference } from './arrival';
import { inChair, without } from './booking';
import type { Command } from './commands';
import { defaultParams, type Params } from './config';
import { dayCloseCheck } from './dayClose';
import { predictShop } from './predict';
import { assignBarber } from './slots';
import type { Instant } from './time';
import type { ShopState } from './types';
import { watchdogTick } from './watchdog';

/** What a customer is told. `moved` and `no_show` come from the late rule (M0-B, M0-C). */
export type PushNotice = Alert | { kind: 'moved'; start: Instant } | { kind: 'no_show' };

export interface TickPlan {
  commands: Command[];
  /** Pushes to send; `customerId` null = a walk-in (nobody to tell). */
  pushes: { bookingId: string; customerId: string | null; notice: PushNotice }[];
  /** Counter chimes: "Is {customer} still in {barber}'s chair?" (§6). */
  chimes: { bookingId: string; barberId: string }[];
  /** Close the day now (§9.1). */
  closeDay: boolean;
}

export interface DayStatus {
  /** End of today's last opening interval (null = closed all day). */
  closingTime: Instant | null;
  keepOpen: boolean;
  /** Already closed today. */
  closed: boolean;
}

export function planTick(
  state: ShopState,
  now: Instant,
  day: DayStatus,
  p: Params = defaultParams,
): TickPlan {
  const plan: TickPlan = { commands: [], pushes: [], chimes: [], closeDay: false };

  // 1. watchdog: overrunning sessions get +5 min steps; chime when crossing the threshold
  for (const b of state.bookings.filter(inChair)) {
    const r = watchdogTick(b, now, p);
    if (!r || r.added === 0) continue;
    plan.commands.push({ type: 'watchdog', bookingId: b.id });
    if (r.chime && b.barberId) plan.chimes.push({ bookingId: b.id, barberId: b.barberId });
  }

  // 2. reassign before shift (§4): persist the moves predict found
  const { predictions, moves } = predictShop(state, now, p);
  for (const m of moves)
    plan.commands.push({ type: 'move', bookingId: m.bookingId, barberId: m.toBarberId, reason: 'reassign' });

  // 3 + 4. late customers, then alerts for everyone still waiting
  for (const b of state.bookings.filter((x) => x.status === 'confirmed')) {
    const pred = predictions.find((x) => x.bookingId === b.id);
    const late = lateAction(state, b, lateReference(b, pred, now), now, p);
    if (late.kind === 'move') {
      const barberId = assignBarber(without(state, b.id), late.slot, now, p);
      plan.commands.push({
        type: 'move',
        bookingId: b.id,
        barberId,
        slotStart: late.slot.start,
        reason: 'late',
      });
      plan.pushes.push({
        bookingId: b.id,
        customerId: b.customerId,
        notice: { kind: 'moved', start: late.slot.start },
      });
      continue;
    }
    if (late.kind === 'no_show') {
      plan.commands.push({ type: 'mark_no_show', bookingId: b.id });
      plan.pushes.push({ bookingId: b.id, customerId: b.customerId, notice: { kind: 'no_show' } });
      continue;
    }
    // whole minutes: what we store (int column) and what the customer reads
    const due = alertsDue(b, pred, now, p).map((a) =>
      a.kind === 'delay' ? { ...a, delayMin: Math.round(a.delayMin) } : a,
    );
    if (!due.length) continue;
    const delay = due.find((a) => a.kind === 'delay');
    plan.commands.push({
      type: 'alert_sent',
      bookingId: b.id,
      ...(delay ? { delayMin: delay.delayMin } : {}),
      ...(due.some((a) => a.kind === 'leave') ? { leave: true } : {}),
    });
    for (const notice of due) plan.pushes.push({ bookingId: b.id, customerId: b.customerId, notice });
  }

  // 5. auto-close once everything is done (§9.1); holds count as "a customer is still active"
  if (day.closingTime !== null && !day.closed) {
    const check = dayCloseCheck(
      { bookings: state.bookings, now, closingTime: day.closingTime, keepOpen: day.keepOpen },
      p,
    );
    plan.closeDay = check.close && !state.holds.some((h) => h.expiresAt > now);
  }
  return plan;
}
