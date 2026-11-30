import { describe, expect, it } from 'vitest';
import { lanes, maxConcurrent } from '../src/capacity';
import { withParams } from '../src/config';
import { addOnMinutes, serviceDuration, totalPaise } from '../src/duration';
import { isAvailable, isOnDutyAt, nextAvailableStart } from '../src/duty';
import { at, breakFor, hhmm, onDuty, services, shopState } from './fixtures';

describe('duration (§2)', () => {
  it('worked example: Haircut 20 + Beard 10, buffers 5 and 5 → 35 min (buffers do not stack)', () => {
    expect(serviceDuration([services.haircut, services.beard])).toBe(35);
  });

  it('single services include their buffer', () => {
    expect(serviceDuration([services.haircut])).toBe(25);
    expect(serviceDuration([services.facial])).toBe(50);
  });

  it('rounds UP to 5 min, never to the 10-min grid', () => {
    expect(serviceDuration([{ baseMin: 22, bufferMin: 5 }])).toBe(30);
    expect(serviceDuration([{ baseMin: 30, bufferMin: 5 }])).toBe(35);
  });

  it('applies the speed factor to work, not the buffer', () => {
    expect(serviceDuration([services.haircut], 1.3)).toBe(35); // 26 + 5 = 31 → 35
  });

  it('step is a named parameter', () => {
    expect(serviceDuration([{ baseMin: 21, bufferMin: 0 }], 1, withParams({ durationStepMin: 1 }))).toBe(21);
  });

  it('add-on mid-chair adds ⌈s × base⌉₅ with no extra buffer', () => {
    expect(addOnMinutes(services.spa)).toBe(20);
    expect(addOnMinutes({ baseMin: 12, bufferMin: 5 })).toBe(15);
  });

  it('rejects an empty service list and sums money in paise', () => {
    expect(() => serviceDuration([])).toThrow();
    expect(totalPaise([{ pricePaise: 15000 }, { pricePaise: 8000 }])).toBe(23000);
  });
});

describe('duty', () => {
  const duty = [onDuty('raju', '09:00', '21:00'), breakFor('raju', '13:00', '13:30')];

  it('a break in the middle of a slot makes it unavailable', () => {
    expect(isAvailable(duty, 'raju', { start: at('12:40'), end: at('13:05') })).toBe(false);
    expect(isAvailable(duty, 'raju', { start: at('13:30'), end: at('13:55') })).toBe(true);
    expect(isOnDutyAt(duty, 'raju', at('13:10'))).toBe(false);
  });

  it('merges back-to-back shifts', () => {
    const split = [
      onDuty('a', '09:00', '13:00'),
      onDuty('a', '13:00', '21:00'),
      onDuty('a', '10:00', '11:00'),
    ];
    expect(isAvailable(split, 'a', { start: at('12:50'), end: at('13:10') })).toBe(true);
  });

  it('nextAvailableStart skips breaks, gaps between shifts, and ends at the shift end', () => {
    expect(hhmm(nextAvailableStart(duty, 'raju', at('12:50'), 25 * 60_000)!)).toBe('13:30');
    const split = [onDuty('a', '09:00', '12:00'), onDuty('a', '14:00', '18:00')];
    expect(hhmm(nextAvailableStart(split, 'a', at('08:00'), 60_000)!)).toBe('09:00');
    expect(hhmm(nextAvailableStart(split, 'a', at('11:50'), 25 * 60_000)!)).toBe('14:00');
    expect(nextAvailableStart(split, 'a', at('17:50'), 25 * 60_000)).toBeNull();
    expect(nextAvailableStart(split, 'a', at('19:00'), 60_000)).toBeNull();
  });

  it('an open-ended off period blocks the rest of the day', () => {
    const d = [
      onDuty('a'),
      { id: 'x', barberId: 'a', status: 'off' as const, startsAt: at('15:00'), endsAt: null },
    ];
    expect(nextAvailableStart(d, 'a', at('14:50'), 25 * 60_000)).toBeNull();
  });
});

describe('capacity (§1)', () => {
  it('lanes = min(barbers on duty, chairs)', () => {
    const five = shopState({ barbers: ['a', 'b', 'c', 'd', 'e'] });
    expect(lanes(five, at('10:00'))).toBe(4); // 5 barbers, 4 chairs
    const two = shopState({ barbers: ['a', 'b'] });
    expect(lanes(two, at('10:00'))).toBe(2); // 4 chairs, 2 barbers
    const s = shopState({ duty: [onDuty('raju'), onDuty('vikash'), onDuty('aman', '14:00', '21:00')] });
    expect(lanes(s, at('10:00'))).toBe(2);
    expect(lanes(s, at('14:00'))).toBe(3);
  });

  it('maxConcurrent counts the peak inside a window', () => {
    const ivs = [
      { start: 0, end: 10 },
      { start: 5, end: 15 },
      { start: 20, end: 30 },
    ];
    expect(maxConcurrent(ivs, { start: 0, end: 30 })).toBe(2);
    expect(maxConcurrent(ivs, { start: 15, end: 20 })).toBe(0);
    expect(maxConcurrent(ivs, { start: 12, end: 25 })).toBe(1);
  });
});
