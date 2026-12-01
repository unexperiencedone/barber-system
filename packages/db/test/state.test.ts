import { atLocal } from '@barber/core';
import { describe, expect, it } from 'vitest';
import { localDay, toShopState } from '../src/state';

const tz = 'Asia/Kolkata';
const now = atLocal('2026-12-01', '16:00', tz); // a Tuesday

const raw = {
  shop: {
    id: 's1',
    slug: 'style-point',
    name: 'Style Point Salon',
    address: 'Kakadeo',
    timezone: tz,
    chairs: 4,
    open_hours: { tue: [['09:00', '21:00']] },
    lat: 26.47,
    lng: 80.29,
    rating: 4.5,
    upi_id: null,
    keep_open: false,
    day_closed: false,
  },
  stations: { wash: 1 },
  services: [],
  barbers: [{ id: 'b1', name: 'Raju', chairNo: 1, speedFactor: '1.10', skills: [] }],
  duty: [{ barberId: 'b1', status: 'on_duty', startsAt: '2026-12-01T03:30:00Z', endsAt: null }],
  bookings: [
    {
      id: 'k1',
      slotStart: '2026-12-01T10:30:00Z',
      plannedEnd: '2026-12-01T10:55:00Z',
      expectedEnd: '2026-12-01T10:55:00Z',
      checkinRequestedAt: null,
      arrivedAt: null,
      startedAt: null,
      endedAt: null,
      watchdogAckedAt: null,
      leaveReminderSentAt: null,
    },
  ],
};

describe('toShopState (RPC JSON → core)', () => {
  // The RPC's shape is checked against the real database by the integration check and pgTAP; here only the mapping.
  const { state, info } = toShopState(raw as never, now);

  it('turns ISO strings into epoch-ms instants and numeric strings into numbers', () => {
    expect(state.bookings[0]!.slotStart).toBe(Date.parse('2026-12-01T10:30:00Z'));
    expect(state.bookings[0]!.startedAt).toBeNull();
    expect(state.duty[0]!.startsAt).toBe(Date.parse('2026-12-01T03:30:00Z'));
    expect(state.barbers[0]!.speedFactor).toBe(1.1);
  });

  it("resolves today's opening hours in the shop timezone and keeps display fields apart", () => {
    expect(state.shop.open).toEqual([
      { start: atLocal('2026-12-01', '09:00', tz), end: atLocal('2026-12-01', '21:00', tz) },
    ]);
    expect(state.holds).toEqual([]);
    expect(info).toMatchObject({
      name: 'Style Point Salon',
      keepOpen: false,
      openHours: raw.shop.open_hours,
    });
  });

  it('localDay spans the shop-local calendar day', () => {
    const { from, to } = localDay(now, tz);
    expect([from, to]).toEqual([atLocal('2026-12-01', '00:00', tz), atLocal('2026-12-02', '00:00', tz)]);
  });
});
