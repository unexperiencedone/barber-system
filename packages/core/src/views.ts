/**
 * Screen view-models. Screens show these and never do time arithmetic themselves (golden rule):
 * "8 min left", "minutes until you leave" and "back in 12 min" are all computed here.
 */
import { defaultParams, type Params } from './config';
import { lateReference } from './arrival';
import { delayAction, shiftOption, timeToLeave, type DelayAction } from './alerts';
import { inChair } from './booking';
import { isOnDutyAt } from './duty';
import { currentSession, effectiveStart, freeFrom, queueOf } from './lane';
import { predictShop } from './predict';
import type { Slot } from './slots';
import { minutes, toMinutes, type Instant } from './time';
import type { Barber, Booking, ShopState } from './types';
import { watchdogTick } from './watchdog';

/** Counter lanes in chair order: chair 1 first; barbers without a fixed chair last, by name (M0-D). */
const byChair = (a: Barber, b: Barber) =>
  (a.chairNo ?? Infinity) - (b.chairNo ?? Infinity) || a.name.localeCompare(b.name);

const minsUntil = (t: Instant, now: Instant) => Math.max(0, Math.ceil(toMinutes(t - now)));
const serviceNames = (state: ShopState, b: Booking) =>
  b.items.map((i) => state.services.find((s) => s.id === i.serviceId)?.name ?? '?');

// ---------------------------------------------------------------- A2 tracker

export interface TrackerView {
  booking: Booking;
  services: string[];
  barberName: string | null;
  effectiveStart: Instant;
  delayMin: number;
  action: DelayAction;
  /** When to leave home (needs the travel estimate saved at booking). */
  leaveAt: Instant | null;
  minutesUntilLeave: number | null;
  /** Leave → arrive → chair → done, the journey bar (M0-S). At the door: leave time + travel (null without travel). */
  arriveAt: Instant | null;
  /** Chair free again: the live end once seated, else the predicted start + the booked length (add-ons included). */
  doneAt: Instant;
  /** Not arrived by this → the worker moves the booking once, then no-show (M0-B). Same reference as the worker. */
  lateMoveAt: Instant;
  /** δ ≥ 15: a closer slot at the same shop, if any (M0-A). */
  shift: Slot | null;
  /** The line before this booking, anonymous (no names or codes of other customers). */
  queue: { inChair: number; ahead: number };
}

export function trackerView(
  state: ShopState,
  bookingId: string,
  now: Instant,
  p: Params = defaultParams,
): TrackerView | null {
  const { predictions, state: s } = predictShop(state, now, p);
  const booking = s.bookings.find((b) => b.id === bookingId);
  if (!booking) return null;
  const pred = predictions.find((x) => x.bookingId === bookingId);
  const eff = effectiveStart(booking.slotStart, pred);
  const leaveAt = booking.travelMin === null ? null : timeToLeave(eff, booking.travelMin, p);
  return {
    booking,
    services: serviceNames(s, booking),
    barberName: s.barbers.find((b) => b.id === booking.barberId)?.name ?? null,
    effectiveStart: eff,
    delayMin: Math.round(pred?.delayMin ?? 0), // shown as "N min late": whole minutes; the ladder keeps the exact δ
    action: delayAction(pred?.delayMin ?? 0, p),
    leaveAt,
    minutesUntilLeave: leaveAt === null ? null : minsUntil(leaveAt, now),
    arriveAt: leaveAt === null ? null : leaveAt + minutes(booking.travelMin!),
    doneAt: inChair(booking) ? booking.expectedEnd : eff + (booking.expectedEnd - booking.slotStart),
    lateMoveAt: lateReference(booking, pred, now) + minutes(p.lateMoveAfterMin),
    shift: pred ? shiftOption(s, booking, pred, now, p) : null,
    queue: {
      inChair: s.bookings.filter(inChair).length,
      // waiting bookings predicted to sit down before this one ("2 ahead of you")
      ahead: s.bookings.filter(
        (b) =>
          b.id !== bookingId &&
          (b.status === 'confirmed' || b.status === 'arrived') &&
          effectiveStart(
            b.slotStart,
            predictions.find((x) => x.bookingId === b.id),
          ) < eff,
      ).length,
    },
  };
}

// ---------------------------------------------------------------- X counter board

const sessionSpan = (startedAt: Instant, endsAt: Instant, now: Instant) => ({
  startedAt,
  endsAt,
  progress: endsAt <= startedAt ? 1 : Math.min(1, Math.max(0, (now - startedAt) / (endsAt - startedAt))),
});

export type LaneStatus = 'in_chair' | 'free' | 'break' | 'off';

export interface LaneView {
  barberId: string;
  name: string;
  chairNo: number | null;
  status: LaneStatus;
  session: null | {
    bookingId: string;
    customerName: string;
    services: string[];
    totalPaise: number;
    minutesLeft: number;
    /** When the cut began and when the chair frees (the tile's progress bar and "done at"). */
    startedAt: Instant;
    endsAt: Instant;
    /** How far through the cut, 0–1 (the tile's progress bar). */
    progress: number;
    extensions: number;
    /** Watchdog chime showing: "Is {customer} still in {barber}'s chair?" */
    needsAnswer: boolean;
  };
  /** Chair free but payment not logged yet. */
  billingPending: { bookingId: string; customerName: string; totalPaise: number }[];
  next: null | { bookingId: string; customerName: string; start: Instant; arrived: boolean };
  /** Minutes until the break ends (null if open-ended or not on a break). */
  backInMin: number | null;
}

export interface CounterView {
  lanes: LaneView[];
  /** Customers who tapped "I'm here", waiting for approval. */
  checkins: {
    bookingId: string;
    /** The lane it belongs to (null = any barber, not yet assigned). */
    barberId: string | null;
    code: string;
    customerName: string;
    slotStart: Instant;
    services: string[];
  }[];
  /** The next bookings across lanes, by predicted start. */
  upcoming: {
    bookingId: string;
    customerName: string;
    start: Instant;
    barberId: string | null;
    barberName: string;
    services: string[];
  }[];
}

export function counterView(state: ShopState, now: Instant, p: Params = defaultParams): CounterView {
  const { predictions, state: s } = predictShop(state, now, p);
  const startOf = (id: string) => predictions.find((x) => x.bookingId === id)?.start ?? Infinity;

  const lanes = [...s.barbers].sort(byChair).map((barber): LaneView => {
    const session = currentSession(s, barber.id);
    const brk = s.duty.find(
      (d) =>
        d.barberId === barber.id &&
        d.status !== 'on_duty' &&
        d.startsAt <= now &&
        (d.endsAt === null || d.endsAt > now),
    );
    const onDuty = isOnDutyAt(s.duty, barber.id, now);
    const head = queueOf(s, barber.id)[0];
    return {
      barberId: barber.id,
      name: barber.name,
      chairNo: barber.chairNo,
      status: session ? 'in_chair' : onDuty ? 'free' : brk?.status === 'break' ? 'break' : 'off',
      session: session
        ? {
            bookingId: session.id,
            customerName: session.customerName,
            services: serviceNames(s, session),
            totalPaise: session.totalPaise,
            minutesLeft: minsUntil(freeFrom(s, barber.id, now, p), now),
            ...sessionSpan(session.startedAt ?? session.slotStart, freeFrom(s, barber.id, now, p), now),
            extensions: session.extensions,
            needsAnswer: watchdogTick(session, now, p)?.needsAnswer ?? false,
          }
        : null,
      billingPending: s.bookings
        .filter((b) => b.barberId === barber.id && b.status === 'in_service' && !inChair(b))
        .map((b) => ({ bookingId: b.id, customerName: b.customerName, totalPaise: b.totalPaise })),
      next: head
        ? {
            bookingId: head.id,
            customerName: head.customerName,
            start: startOf(head.id),
            arrived: head.status === 'arrived',
          }
        : null,
      backInMin: brk?.status === 'break' && brk.endsAt !== null ? minsUntil(brk.endsAt, now) : null,
    };
  });

  const waiting = s.bookings.filter((b) => b.status === 'confirmed' || b.status === 'arrived');
  return {
    lanes,
    checkins: waiting
      .filter((b) => b.status === 'confirmed' && b.checkinRequestedAt !== null)
      .map((b) => ({
        bookingId: b.id,
        barberId: b.barberId,
        code: b.code,
        customerName: b.customerName,
        slotStart: b.slotStart,
        services: serviceNames(s, b),
      })),
    upcoming: waiting
      .map((b) => ({
        bookingId: b.id,
        customerName: b.customerName,
        start: startOf(b.id),
        barberId: b.barberId,
        barberName: s.barbers.find((x) => x.id === b.barberId)?.name ?? '—',
        services: serviceNames(s, b),
      }))
      .sort((a, b) => a.start - b.start),
  };
}

// ---------------------------------------------------------------- barber dashboard (M0-F)

/** A lane as its barber sees it: the same as the Counter Board, minus every money field. */
export type BarberLane = Omit<LaneView, 'session' | 'billingPending'> & {
  session: Omit<NonNullable<LaneView['session']>, 'totalPaise'> | null;
  billingPending: { bookingId: string; customerName: string }[];
};

export interface BarberDayView {
  lane: BarberLane;
  /** Waiting for this barber, by predicted start. */
  queue: CounterView['upcoming'];
  /** Services finished today, oldest first. No money: barbers see their work, not earnings (M0-F). */
  done: {
    bookingId: string;
    customerName: string;
    services: string[];
    startedAt: Instant | null;
    endedAt: Instant | null;
  }[];
}

export function barberDayView(
  state: ShopState,
  barberId: string,
  now: Instant,
  p: Params = defaultParams,
): BarberDayView | null {
  const counter = counterView(state, now, p);
  const lane = counter.lanes.find((l) => l.barberId === barberId);
  if (!lane) return null;
  const { session, billingPending, ...rest } = lane;
  const withoutMoney = session && (({ totalPaise: _, ...s }) => s)(session);
  return {
    lane: {
      ...rest,
      session: withoutMoney,
      billingPending: billingPending.map(({ bookingId, customerName }) => ({ bookingId, customerName })),
    },
    queue: counter.upcoming.filter((u) => u.barberId === barberId),
    done: state.bookings
      .filter((b) => b.barberId === barberId && b.status === 'completed')
      .sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0))
      .map((b) => ({
        bookingId: b.id,
        customerName: b.customerName,
        services: serviceNames(state, b),
        startedAt: b.startedAt,
        endedAt: b.endedAt,
      })),
  };
}
