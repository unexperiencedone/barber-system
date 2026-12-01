/**
 * The typed command set (architecture §5.2). UI, worker and the future voice/AI layer change state ONLY through these.
 *
 * `execute` is pure: it validates the command and returns row changes + audit events. The caller writes the
 * changes to Postgres in one transaction, updates Redis and broadcasts. Undo = the inverted changes (5-s window).
 */
import { defaultParams, type Params } from './config';
import { inArrivalWindow } from './arrival';
import {
  bookingServices,
  canDo,
  inChair,
  isActive,
  isWaiting,
  lengthMs,
  servicesById,
  without,
} from './booking';
import { addOnMinutes, serviceDuration, totalPaise } from './duration';
import { isOnDutyAt } from './duty';
import { currentSession, effectiveStart } from './lane';
import { predictShop } from './predict';
import { assignBarber, findSlots } from './slots';
import { canTransition } from './stateMachine';
import { minutes, type Instant } from './time';
import type {
  Booking,
  BookingEvent,
  BookingStatus,
  DutyPeriod,
  DutyStatus,
  EventSource,
  Payment,
  PaymentMethod,
  Service,
  ShopState,
} from './types';
import { watchdogTick } from './watchdog';

// ---------------------------------------------------------------- commands

export type Command =
  | { type: 'set_status'; barberId: string; status: DutyStatus; minutes?: number }
  | { type: 'check_in'; bookingId: string } // customer taps "I'm here"
  | { type: 'reject_check_in'; bookingId: string } // counter taps "Not here"
  | { type: 'mark_arrived'; bookingId: string; override?: boolean } // counter approves; override = outside window
  | { type: 'start'; bookingId: string; barberId?: string } // "Start next", always a manual tap
  /** `fit`: customer self-service before the start. Must fit the barber's free time without moving anyone (no M0-Q1 shove). */
  | { type: 'add_service'; bookingId: string; serviceId: string; fit?: boolean }
  | { type: 'walk_in'; serviceIds: string[]; barberId?: string; customerName?: string }
  | {
      type: 'book'; // app booking (architecture §5.1): the slot must still be feasible at confirm time
      serviceIds: string[];
      slotStart: Instant;
      customerId: string;
      customerName: string;
      travelMin: number | null;
    }
  | { type: 'free_chair'; bookingId: string } // chair free, billing pending
  | { type: 'complete'; bookingId: string; method: PaymentMethod } // Paid & Done
  | { type: 'ack_overrun'; bookingId: string } // "still in chair" (B1)
  | { type: 'cancel'; bookingId: string }
  | { type: 'mark_no_show'; bookingId: string }
  | {
      type: 'move';
      bookingId: string;
      barberId: string;
      slotStart?: Instant;
      reason: 'reassign' | 'late' | 'shift';
    }
  | { type: 'watchdog'; bookingId: string }
  /** "I'm on my way" after the leave time passed: tells the counter, changes no times (the late rule still applies). */
  | { type: 'on_my_way'; bookingId: string }
  | { type: 'alert_sent'; bookingId: string; delayMin?: number; leave?: boolean } // debounce state (§5.2), worker only
  | { type: 'undo'; changes: Change[]; at: Instant };

export interface CommandContext {
  now: Instant;
  actorId: string | null;
  source: EventSource;
  newId: () => string;
  params?: Params;
}

type Tables = { bookings: Booking; payments: Payment; duty_periods: DutyPeriod };
/** One row change, in the shape the DB layer writes. */
export type Change = {
  [T in keyof Tables]:
    | { table: T; op: 'update'; id: string; before: Partial<Tables[T]>; after: Partial<Tables[T]> }
    | { table: T; op: 'insert' | 'delete'; row: Tables[T] };
}[keyof Tables];

export type CommandError =
  | 'not_found'
  | 'bad_transition'
  | 'outside_window'
  | 'barber_unavailable'
  | 'not_allowed'
  | 'no_capacity'
  | 'undo_expired';

export type CommandResult =
  { ok: true; changes: Change[]; events: BookingEvent[]; at: Instant } | { ok: false; error: CommandError };

// ---------------------------------------------------------------- helpers

type Ctx = CommandContext & { p: Params };
type Ok = Extract<CommandResult, { ok: true }>;
const fail = (error: CommandError): CommandResult => ({ ok: false, error });

function patch(b: Booking, after: Partial<Booking>): Change {
  const before = Object.fromEntries(
    Object.keys(after).map((k) => [k, b[k as keyof Booking]]),
  ) as Partial<Booking>;
  return { table: 'bookings', op: 'update', id: b.id, before, after };
}

const event = (
  x: Ctx,
  command: string,
  bookingId: string,
  from: BookingStatus | null,
  to: BookingStatus,
  source = x.source,
): BookingEvent => ({
  id: x.newId(),
  bookingId,
  command,
  fromStatus: from,
  toStatus: to,
  actorId: x.actorId,
  source,
  at: x.now,
});

/** One booking update + its audit event. */
const update = (x: Ctx, command: string, b: Booking, after: Partial<Booking>, source?: EventSource): Ok => ({
  ok: true,
  changes: [patch(b, after)],
  events: [event(x, command, b.id, b.status, after.status ?? b.status, source)],
  at: x.now,
});

/** Sold time ends when the chair is released early, so the rest can be resold (M0-Q1). */
const releasedEnd = (b: Booking, at: Instant) => Math.max(b.slotStart, Math.min(b.plannedEnd, at));

const CODE_ALPHABET = '2346789BCDFGHJKMNPQRTVWXY';
/** Short customer-facing code (#4K7Q) derived from the id. */
export function bookingCode(id: string): string {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return Array.from({ length: 4 }, (_, i) => CODE_ALPHABET[(h >>> (i * 5)) % CODE_ALPHABET.length]).join('');
}

/** Find a booking, check the transition, then run `fn`. */
/**
 * Customer "+ Add service" before the start: the longer booking must still start at the same time with the same
 * barber, without moving anyone else. It extends the SOLD time (plannedEnd), so the DB overlap guard covers it.
 */
function addServiceFitting(s: ShopState, b: Booking, svc: Service, speed: number, x: Ctx): CommandResult {
  if (b.status !== 'confirmed' || x.now >= b.slotStart || !b.barberId) return fail('not_allowed');
  if (b.items.some((i) => i.serviceId === svc.id)) return fail('not_allowed');
  const ids = [...b.items.map((i) => i.serviceId), svc.id];
  const slot = findSlots(without(s, b.id), ids, x.now, x.p, {
    from: b.slotStart,
    customerId: b.customerId,
    barberIds: [b.barberId],
    leadMin: 0,
  })[0];
  if (slot?.start !== b.slotStart) return fail('no_capacity');
  const end = b.slotStart + minutes(serviceDuration([...bookingServices(s, b), svc], speed, x.p));
  const items = [
    ...b.items,
    { serviceId: svc.id, pricePaise: svc.pricePaise, plannedMin: svc.baseMin, addedMidChair: false },
  ];
  return update(x, 'add_service', b, {
    items,
    totalPaise: totalPaise(items),
    plannedEnd: end,
    expectedEnd: end,
  });
}

function withBooking(
  state: ShopState,
  id: string,
  to: BookingStatus | null,
  fn: (b: Booking) => CommandResult,
): CommandResult {
  const b = state.bookings.find((x) => x.id === id);
  if (!b) return fail('not_found');
  if (to && !canTransition(b.status, to)) return fail('bad_transition');
  return fn(b);
}

// ---------------------------------------------------------------- handlers

type Handlers = {
  [K in Command['type']]: (s: ShopState, c: Extract<Command, { type: K }>, x: Ctx) => CommandResult;
};

const handlers: Handlers = {
  set_status(s, c, x) {
    if (!s.barbers.some((b) => b.id === c.barberId)) return fail('not_found');
    const open = (d: DutyPeriod) =>
      d.barberId === c.barberId && d.startsAt <= x.now && (d.endsAt === null || d.endsAt > x.now);
    // End any running break / off now; then add the new period.
    const changes: Change[] = s.duty
      .filter((d) => open(d) && d.status !== 'on_duty')
      .map((d) => ({
        table: 'duty_periods',
        op: 'update',
        id: d.id,
        before: { endsAt: d.endsAt },
        after: { endsAt: x.now },
      }));
    const onShift = s.duty.some((d) => open(d) && d.status === 'on_duty');
    if (c.status !== 'on_duty' || !onShift) {
      const endsAt = c.minutes && c.status !== 'on_duty' ? x.now + minutes(c.minutes) : null;
      changes.push({
        table: 'duty_periods',
        op: 'insert',
        row: { id: x.newId(), barberId: c.barberId, status: c.status, startsAt: x.now, endsAt },
      });
    }
    return { ok: true, changes, events: [], at: x.now };
  },

  check_in: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) =>
      b.status === 'confirmed' ? update(x, c.type, b, { checkinRequestedAt: x.now }) : fail('bad_transition'),
    ),

  on_my_way: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) =>
      b.status === 'confirmed' && b.checkinRequestedAt === null
        ? { ok: true, changes: [], events: [event(x, c.type, b.id, b.status, b.status)], at: x.now }
        : fail('bad_transition'),
    ),

  reject_check_in: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) =>
      b.checkinRequestedAt ? update(x, c.type, b, { checkinRequestedAt: null }) : fail('bad_transition'),
    ),

  mark_arrived: (s, c, x) =>
    withBooking(s, c.bookingId, 'arrived', (b) => {
      const pred = predictShop(s, x.now, x.p).predictions.find((y) => y.bookingId === b.id);
      if (!c.override && !inArrivalWindow(x.now, effectiveStart(b.slotStart, pred), x.p))
        return fail('outside_window');
      return update(x, c.type, b, { status: 'arrived', arrivedAt: x.now, checkinRequestedAt: null });
    }),

  start: (s, c, x) =>
    withBooking(s, c.bookingId, 'in_service', (b) => {
      const barber = s.barbers.find((y) => y.id === (c.barberId ?? b.barberId));
      if (
        !barber ||
        !canDo(
          barber.skills,
          b.items.map((i) => i.serviceId),
        )
      )
        return fail('not_allowed');
      if (!isOnDutyAt(s.duty, barber.id, x.now)) return fail('barber_unavailable');
      const result = update(x, c.type, b, {
        status: 'in_service',
        barberId: barber.id,
        startedAt: x.now,
        expectedEnd: x.now + lengthMs(b),
      });
      // A forgotten session still in this chair closes as completed, payment not logged (§6, B4).
      const ghost = currentSession(s, barber.id);
      if (ghost) {
        const closeGhost = update(
          x,
          'auto_close',
          ghost,
          {
            status: 'completed',
            endedAt: x.now,
            expectedEnd: x.now,
            plannedEnd: releasedEnd(ghost, x.now),
            paymentMissing: true,
          },
          'system',
        );
        result.changes.unshift(...closeGhost.changes);
        result.events.unshift(...closeGhost.events);
      }
      return result;
    }),

  add_service: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) => {
      const svc = s.services.find((y) => y.id === c.serviceId);
      const barber = s.barbers.find((y) => y.id === b.barberId);
      if (!svc) return fail('not_found');
      if (!isActive(b) || (b.status === 'in_service' && !svc.isAddonAllowed)) return fail('not_allowed');
      if (barber && !barber.skills.includes(svc.id)) return fail('not_allowed');
      const speed = barber?.speedFactor ?? 1;
      if (c.fit) return addServiceFitting(s, b, svc, speed, x);
      const midChair = b.status === 'in_service';
      // Never rejected for running into the next booking: predict() reassigns or shifts the others (M0-Q1).
      const expectedEnd = midChair
        ? b.expectedEnd + minutes(addOnMinutes(svc, speed, x.p))
        : b.slotStart + minutes(serviceDuration([...bookingServices(s, b), svc], speed, x.p));
      const items = [
        ...b.items,
        { serviceId: svc.id, pricePaise: svc.pricePaise, plannedMin: svc.baseMin, addedMidChair: midChair },
      ];
      return update(x, c.type, b, { items, totalPaise: totalPaise(items), expectedEnd });
    }),

  walk_in(s, c, x) {
    const opts = {
      leadMin: 0,
      gridMin: x.p.durationStepMin,
      ...(c.barberId ? { barberIds: [c.barberId] } : {}),
    };
    const slot = findSlots(s, c.serviceIds, x.now, x.p, opts)[0];
    if (!slot) return fail('no_capacity');
    const barberId = c.barberId ?? assignBarber(s, slot, x.now, x.p);
    const row = newBooking(s, x, {
      serviceIds: c.serviceIds,
      barberId,
      start: slot.start,
      anyBarber: !c.barberId,
      source: 'walk_in',
      status: 'arrived',
      customerId: null,
      customerName: c.customerName ?? 'Walk-in',
      arrivedAt: x.now,
      travelMin: null,
    });
    return {
      ok: true,
      changes: [{ table: 'bookings', op: 'insert', row }],
      events: [event(x, c.type, row.id, null, 'arrived')],
      at: x.now,
    };
  },

  book(s, c, x) {
    if (x.actorId !== c.customerId) return fail('not_allowed');
    const known = new Set(s.services.map((sv) => sv.id));
    if (
      !c.serviceIds.length ||
      new Set(c.serviceIds).size !== c.serviceIds.length ||
      !c.serviceIds.every((id) => known.has(id))
    )
      return fail('not_found'); // input from the client: never let an unknown id reach servicesById (it throws)
    const slot = findSlots(s, c.serviceIds, x.now, x.p, { customerId: c.customerId }).find(
      (sl) => sl.start === c.slotStart,
    );
    if (!slot) return fail('no_capacity');
    // keep the barber this customer's hold reserved, if it is still free for them
    const held = s.holds.find(
      (h) =>
        h.customerId === c.customerId && h.slotStart === c.slotStart && slot.barberIds.includes(h.barberId),
    );
    const row = newBooking(s, x, {
      serviceIds: c.serviceIds,
      barberId: held?.barberId ?? assignBarber(s, slot, x.now, x.p),
      start: slot.start,
      anyBarber: true,
      source: 'app',
      status: 'confirmed',
      customerId: c.customerId,
      customerName: c.customerName,
      arrivedAt: null,
      travelMin: c.travelMin,
    });
    return {
      ok: true,
      changes: [{ table: 'bookings', op: 'insert', row }],
      events: [event(x, c.type, row.id, null, 'confirmed')],
      at: x.now,
    };
  },

  free_chair: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) =>
      inChair(b)
        ? update(x, c.type, b, {
            billingPending: true,
            endedAt: x.now,
            expectedEnd: x.now,
            plannedEnd: releasedEnd(b, x.now),
          })
        : fail('bad_transition'),
    ),

  complete: (s, c, x) =>
    withBooking(s, c.bookingId, 'completed', (b) => {
      const endedAt = b.endedAt ?? x.now;
      const result = update(x, c.type, b, {
        status: 'completed',
        billingPending: false,
        endedAt,
        expectedEnd: endedAt,
        plannedEnd: releasedEnd(b, endedAt),
      });
      const payment: Payment = {
        id: x.newId(),
        bookingId: b.id,
        amountPaise: b.totalPaise,
        method: c.method,
        loggedBy: x.actorId,
        loggedAt: x.now,
      };
      result.changes.push({ table: 'payments', op: 'insert', row: payment });
      return result;
    }),

  ack_overrun: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) =>
      inChair(b) ? update(x, c.type, b, { watchdogAckedAt: x.now }) : fail('bad_transition'),
    ),

  cancel: (s, c, x) =>
    withBooking(s, c.bookingId, 'cancelled', (b) => update(x, c.type, b, { status: 'cancelled' })),

  mark_no_show: (s, c, x) =>
    withBooking(s, c.bookingId, 'no_show', (b) => update(x, c.type, b, { status: 'no_show' })),

  move: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) => {
      const barber = s.barbers.find((y) => y.id === c.barberId);
      if (
        !isWaiting(b) ||
        !barber ||
        !canDo(
          barber.skills,
          b.items.map((i) => i.serviceId),
        )
      )
        return fail('not_allowed');
      if (c.slotStart === undefined) return update(x, c.type, b, { barberId: barber.id });
      const end = c.slotStart + lengthMs(b);
      return update(x, c.type, b, {
        barberId: barber.id,
        slotStart: c.slotStart,
        plannedEnd: end,
        expectedEnd: end,
        lastNotifiedDelayMin: 0,
        lateMoves: b.lateMoves + (c.reason === 'late' ? 1 : 0),
      });
    }),

  watchdog: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) => {
      const r = watchdogTick(b, x.now, x.p);
      if (!r) return fail('bad_transition');
      return update(x, c.type, b, { expectedEnd: r.expectedEnd, extensions: r.extensions }, 'watchdog');
    }),

  alert_sent: (s, c, x) =>
    withBooking(s, c.bookingId, null, (b) => {
      const after: Partial<Booking> = {};
      if (c.delayMin !== undefined) {
        after.lastNotifiedDelayMin = c.delayMin;
        after.delayAlertsSent = b.delayAlertsSent + 1;
      }
      if (c.leave) after.leaveReminderSentAt = x.now;
      return { ok: true, changes: [patch(b, after)], events: [], at: x.now };
    }),

  undo(_s, c, x) {
    if (x.now - c.at > x.p.undoWindowSec * 1000) return fail('undo_expired');
    const changes = invert(c.changes);
    const events = changes.flatMap((ch) =>
      ch.table === 'bookings' && ch.op === 'update' && ch.after.status && ch.before.status
        ? [event(x, 'undo', ch.id, ch.before.status, ch.after.status)]
        : [],
    );
    return { ok: true, changes, events, at: x.now };
  },
};

// ---------------------------------------------------------------- new bookings

type NewBooking = Pick<
  Booking,
  'barberId' | 'anyBarber' | 'source' | 'status' | 'customerId' | 'customerName' | 'arrivedAt' | 'travelMin'
> & { serviceIds: string[]; barberId: string; start: Instant };

/** A fresh booking row: items snapshot today's prices; planned = expected end = start + D (§2). */
function newBooking(s: ShopState, x: Ctx, o: NewBooking): Booking {
  const services = servicesById(s, o.serviceIds);
  const speed = s.barbers.find((b) => b.id === o.barberId)!.speedFactor;
  const end = o.start + minutes(serviceDuration(services, speed, x.p));
  const id = x.newId();
  const items = services.map((sv) => ({
    serviceId: sv.id,
    pricePaise: sv.pricePaise,
    plannedMin: sv.baseMin,
    addedMidChair: false,
  }));
  return {
    id,
    shopId: s.shop.id,
    code: bookingCode(id),
    customerId: o.customerId,
    customerName: o.customerName,
    barberId: o.barberId,
    anyBarber: o.anyBarber,
    source: o.source,
    status: o.status,
    slotStart: o.start,
    plannedEnd: end,
    expectedEnd: end,
    items,
    totalPaise: totalPaise(items),
    billingPending: false,
    paymentMissing: false,
    checkinRequestedAt: null,
    arrivedAt: o.arrivedAt,
    startedAt: null,
    endedAt: null,
    extensions: 0,
    watchdogAckedAt: null,
    lateMoves: 0,
    travelMin: o.travelMin,
    lastNotifiedDelayMin: 0,
    delayAlertsSent: 0,
    leaveReminderSentAt: null,
  };
}

// ---------------------------------------------------------------- public API

export function execute(state: ShopState, cmd: Command, ctx: CommandContext): CommandResult {
  const x: Ctx = { ...ctx, p: ctx.params ?? defaultParams };
  const handler = handlers[cmd.type] as (s: ShopState, c: Command, x: Ctx) => CommandResult;
  return handler(state, cmd, x);
}

/** The changes that reverse `changes` (applied in reverse order). */
export function invert(changes: Change[]): Change[] {
  return [...changes].reverse().map((ch): Change => {
    if (ch.op === 'update') return { ...ch, before: ch.after, after: ch.before } as Change;
    return { ...ch, op: ch.op === 'insert' ? 'delete' : 'insert' } as Change;
  });
}

/** Apply changes to an in-memory state (previews, tests, the Counter Board's optimistic update). Payments aren't part of ShopState. */
export function applyChanges(state: ShopState, changes: Change[]): ShopState {
  let { bookings, duty } = state;
  for (const ch of changes) {
    if (ch.table === 'bookings') {
      if (ch.op === 'update') bookings = bookings.map((b) => (b.id === ch.id ? { ...b, ...ch.after } : b));
      else if (ch.op === 'insert') bookings = [...bookings, ch.row];
      else bookings = bookings.filter((b) => b.id !== ch.row.id);
    } else if (ch.table === 'duty_periods') {
      if (ch.op === 'update') duty = duty.map((d) => (d.id === ch.id ? { ...d, ...ch.after } : d));
      else if (ch.op === 'insert') duty = [...duty, ch.row];
      else duty = duty.filter((d) => d.id !== ch.row.id);
    }
  }
  return { ...state, bookings, duty };
}

/** Services the customer could still add to this booking right now (each one passes `add_service` fit mode). */
export function addableServices(
  state: ShopState,
  bookingId: string,
  now: Instant,
  p: Params = defaultParams,
) {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b || b.status !== 'confirmed' || now >= b.slotStart) return [];
  const barber = state.barbers.find((x) => x.id === b.barberId);
  return state.services.filter(
    (svc) =>
      !b.items.some((i) => i.serviceId === svc.id) &&
      (!barber || barber.skills.includes(svc.id)) &&
      execute(
        state,
        { type: 'add_service', bookingId, serviceId: svc.id, fit: true },
        { now, actorId: null, source: 'button', newId: () => 'probe', params: p },
      ).ok,
  );
}
