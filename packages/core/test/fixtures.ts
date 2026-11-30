/** A Style Point Salon day (Tue 1 Dec 2026, Asia/Kolkata) used by every test. */
import { atLocal, minutes, type Instant } from '../src/time';
import type { Booking, DutyPeriod, Service, ShopState } from '../src/types';

export const TZ = 'Asia/Kolkata';
export const DAY = '2026-12-01';
/** Shop-local wall-clock time today → instant. */
export const at = (hhmm: string): Instant => atLocal(DAY, hhmm, TZ);

const svc = (
  id: string,
  baseMin: number,
  bufferMin: number,
  pricePaise: number,
  stationType: string | null = null,
): Service => ({
  id,
  name: id,
  baseMin,
  bufferMin,
  pricePaise,
  stationType,
  isAddonAllowed: true,
});

export const services = {
  haircut: svc('haircut', 20, 5, 15000),
  beard: svc('beard', 10, 5, 8000),
  wash: svc('wash', 10, 5, 6000, 'wash'),
  facial: svc('facial', 40, 10, 40000, 'facial_room'),
  spa: svc('spa', 20, 5, 30000),
};

const ALL = Object.keys(services);

export const onDuty = (barberId: string, from = '09:00', to = '21:00'): DutyPeriod => ({
  id: `duty-${barberId}-${from}`,
  barberId,
  status: 'on_duty',
  startsAt: at(from),
  endsAt: at(to),
});

export const breakFor = (barberId: string, from: string, to: string): DutyPeriod => ({
  id: `break-${barberId}-${from}`,
  barberId,
  status: 'break',
  startsAt: at(from),
  endsAt: at(to),
});

let seq = 0;
/** A booking with sensible defaults. `minutes` = D_k; `start` is shop-local HH:MM. */
export function booking(
  o: Partial<Booking> & { start: string; min: number; barberId: string | null; services?: string[] },
): Booking {
  const { start, min, services: ids = ['haircut'], ...rest } = o;
  const slotStart = at(start);
  return {
    id: `b${++seq}`,
    shopId: 'shop',
    code: `K${seq}`,
    customerId: `cust${seq}`,
    customerName: `Customer ${seq}`,
    anyBarber: true,
    source: 'app',
    status: 'confirmed',
    slotStart,
    plannedEnd: slotStart + minutes(min),
    expectedEnd: slotStart + minutes(min),
    items: ids.map((id) => ({
      serviceId: id,
      pricePaise: services[id as keyof typeof services].pricePaise,
      plannedMin: services[id as keyof typeof services].baseMin,
      addedMidChair: false,
    })),
    totalPaise: ids.reduce((s, id) => s + services[id as keyof typeof services].pricePaise, 0),
    billingPending: false,
    paymentMissing: false,
    checkinRequestedAt: null,
    arrivedAt: null,
    startedAt: null,
    endedAt: null,
    extensions: 0,
    watchdogAckedAt: null,
    lateMoves: 0,
    travelMin: null,
    lastNotifiedDelayMin: 0,
    delayAlertsSent: 0,
    leaveReminderSentAt: null,
    ...rest,
  };
}

/** A session in the chair since `start`, expected to end at `end`. */
export const inChairSince = (
  o: Partial<Booking> & { start: string; end: string; barberId: string; services?: string[] },
) => {
  const { end, ...rest } = o;
  const b = booking({ ...rest, min: (at(end) - at(o.start)) / 60_000, status: 'in_service' });
  return { ...b, startedAt: b.slotStart, arrivedAt: b.slotStart };
};

/** A shop state; `barbers` is a list of barber ids (all skills, on duty 09:00–21:00 unless `duty` is given). */
export function shopState(o: Partial<Omit<ShopState, 'barbers'>> & { barbers?: string[] } = {}): ShopState {
  const { barbers: names = ['raju', 'vikash', 'aman'], ...rest } = o;
  return {
    shop: {
      id: 'shop',
      timezone: TZ,
      chairs: 4,
      stations: { wash: 1, facial_room: 1 },
      open: [{ start: at('09:00'), end: at('21:00') }],
    },
    services: Object.values(services),
    barbers: names.map((id, i) => ({ id, name: id, chairNo: i + 1, speedFactor: 1, skills: ALL })),
    duty: names.map((id) => onDuty(id)),
    bookings: [],
    holds: [],
    ...rest,
  };
}

/** HH:MM in shop time, for readable assertions. */
export const hhmm = (t: Instant): string => new Date(t + minutes(330)).toISOString().slice(11, 16);
