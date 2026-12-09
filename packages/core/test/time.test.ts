import { describe, expect, it } from 'vitest';
import {
  atLocal,
  ceilStep,
  ceilToGrid,
  localParts,
  openIntervals,
  openState,
  overlaps,
  tzOffsetMin,
  type OpenHours,
} from '../src/time';
import { at, hhmm, TZ } from './fixtures';

describe('time', () => {
  it('Asia/Kolkata is UTC+5:30 and UTC is +0', () => {
    expect(tzOffsetMin(at('12:00'), TZ)).toBe(330);
    expect(tzOffsetMin(at('12:00'), 'UTC')).toBe(0);
    expect(tzOffsetMin(Date.UTC(2026, 0, 15), 'America/New_York')).toBe(-300);
  });

  it('atLocal converts shop wall-clock time to UTC', () => {
    expect(new Date(atLocal('2026-12-01', '16:20', TZ)).toISOString()).toBe('2026-12-01T10:50:00.000Z');
  });

  it('ceilStep rounds up and ignores float noise', () => {
    expect(ceilStep(35, 5)).toBe(35);
    expect(ceilStep(36, 5)).toBe(40);
    expect(ceilStep(1.1 * 20, 5)).toBe(25);
    expect(ceilStep(20.000000000000004, 5)).toBe(20);
  });

  it('ceilToGrid snaps to the 10-min grid in shop-local time', () => {
    expect(hhmm(ceilToGrid(at('16:01'), 10, TZ))).toBe('16:10');
    expect(hhmm(ceilToGrid(at('16:10'), 10, TZ))).toBe('16:10');
    // Nepal is UTC+5:45: the grid must still land on local :00/:10, not UTC ones.
    const t = Date.UTC(2026, 11, 1, 10, 16); // 16:01 local in Kathmandu
    const snapped = ceilToGrid(t, 10, 'Asia/Kathmandu');
    expect(localParts(snapped, 'Asia/Kathmandu').hhmm).toBe('16:10');
  });

  it('localParts and openIntervals use the shop-local day', () => {
    expect(localParts(at('23:30'), TZ)).toEqual({ date: '2026-12-01', weekday: 'tue', hhmm: '23:30' });
    const iv = openIntervals(
      {
        tue: [
          ['09:00', '13:00'],
          ['14:00', '21:00'],
        ],
      },
      at('10:00'),
      TZ,
    );
    expect(iv.map((x) => [hhmm(x.start), hhmm(x.end)])).toEqual([
      ['09:00', '13:00'],
      ['14:00', '21:00'],
    ]);
    expect(openIntervals({ mon: [['09:00', '21:00']] }, at('10:00'), TZ)).toEqual([]);
  });

  it('overlaps uses half-open intervals', () => {
    expect(overlaps({ start: 0, end: 10 }, { start: 10, end: 20 })).toBe(false);
    expect(overlaps({ start: 0, end: 11 }, { start: 10, end: 20 })).toBe(true);
  });

  it('openState: open until closing, else the next opening and how many days away', () => {
    const hours: OpenHours = { tue: [['09:00', '21:00']], wed: [['10:00', '20:00']] };
    const open = openState(hours, at('10:00'), TZ);
    expect(open.open && hhmm(open.closesAt)).toBe('21:00');
    const night = openState(hours, at('22:20'), TZ); // Tue 22:20 → Wed 10:00
    expect(night.open).toBe(false);
    expect(!night.open && night.inDays).toBe(1);
    expect(!night.open && night.opensAt !== null && hhmm(night.opensAt)).toBe('10:00');
    const morning = openState(hours, at('07:00'), TZ); // before opening today
    expect(!morning.open && morning.inDays).toBe(0);
    expect(openState({}, at('10:00'), TZ)).toEqual({ open: false, opensAt: null, inDays: null });
  });

  it('openState: a 24-hour shop is always open and closes at midnight', () => {
    const allDay = Object.fromEntries(
      ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, [['00:00', '24:00']]]),
    ) as OpenHours;
    const s = openState(allDay, at('23:30'), TZ);
    expect(s.open).toBe(true);
    expect(s.open && new Date(s.closesAt).toISOString()).toBe('2026-12-01T18:30:00.000Z'); // 00:00 IST Wed
  });
});
