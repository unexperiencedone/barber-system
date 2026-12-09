import { describe, expect, it } from 'vitest';
import { dayCloseCheck } from '../src/dayClose';
import { nearbyArea, rankNearby, type NearbyShop } from '../src/nearby';
import { canTransition, isTerminal } from '../src/stateMachine';
import { minutes } from '../src/time';
import { isPaused, watchdogTick } from '../src/watchdog';
import { at, booking, hhmm, inChairSince } from './fixtures';

describe('watchdog (§6)', () => {
  const session = inChairSince({ barberId: 'raju', start: '15:30', end: '16:00' });

  it('does nothing before the expected end, and ignores sessions not in the chair', () => {
    expect(watchdogTick(session, at('16:00'))).toMatchObject({ added: 0, extensions: 0, chime: false });
    expect(watchdogTick({ ...session, billingPending: true }, at('16:10'))).toBeNull();
    expect(watchdogTick(booking({ barberId: 'raju', start: '16:00', min: 25 }), at('16:30'))).toBeNull();
  });

  it('extends by 5 min when overrunning', () => {
    const r = watchdogTick(session, at('16:01'))!;
    expect([hhmm(r.expectedEnd), r.extensions, r.chime]).toEqual(['16:05', 1, false]);
  });

  it('chimes when crossing 3 extensions, only once', () => {
    expect(watchdogTick({ ...session, expectedEnd: at('16:10'), extensions: 2 }, at('16:11'))).toMatchObject({
      extensions: 3,
      chime: true,
      needsAnswer: true,
      pause: false,
    });
    expect(watchdogTick({ ...session, expectedEnd: at('16:15'), extensions: 3 }, at('16:16'))!.chime).toBe(
      false,
    );
  });

  it('pauses at 5 extensions if unanswered; ack_overrun stops the pause (B1)', () => {
    const ghost = { ...session, expectedEnd: at('16:20'), extensions: 4 };
    expect(watchdogTick(ghost, at('16:21'))!.pause).toBe(true);
    expect(watchdogTick({ ...ghost, watchdogAckedAt: at('16:12') }, at('16:21'))).toMatchObject({
      pause: false,
      needsAnswer: false,
    });
    expect(isPaused({ ...ghost, extensions: 5 })).toBe(true);
    expect(isPaused({ ...ghost, extensions: 5, watchdogAckedAt: at('16:12') })).toBe(false);
  });

  it('catches up after missed ticks (B3)', () => {
    const r = watchdogTick(session, at('16:12'))!; // 12 min over → 3 extensions → 16:15
    expect([hhmm(r.expectedEnd), r.added, r.chime]).toEqual(['16:15', 3, true]);
  });
});

describe('day auto-close (§9.1)', () => {
  const close = at('21:00');
  const check = (bookings: ReturnType<typeof booking>[], now = at('21:05'), keepOpen = false) =>
    dayCloseCheck({ bookings, now, closingTime: close, keepOpen });

  it('closes after closing time when all chairs are free and nobody is in line', () => {
    expect(
      check([{ ...booking({ barberId: 'raju', start: '20:00', min: 25 }), status: 'completed' }]),
    ).toEqual({ close: true, blockers: [] });
  });

  it('not before closing time', () => {
    expect(check([], at('20:59')).blockers).toEqual(['before_close']);
  });

  it('held vs not held: "Keep day open" stops the auto-close', () => {
    expect(check([], at('21:05'), true)).toEqual({ close: false, blockers: ['held'] });
    expect(check([], at('21:05'), false).close).toBe(true);
  });

  it('waits for in-service (incl. billing pending), arrived and upcoming customers', () => {
    const inChair = inChairSince({ barberId: 'raju', start: '20:40', end: '21:10' });
    expect(check([{ ...inChair, billingPending: true }]).blockers).toEqual(['in_service']);
    expect(
      check([{ ...booking({ barberId: 'raju', start: '20:50', min: 25 }), status: 'arrived' }]).blockers,
    ).toEqual(['arrived']);
    expect(check([booking({ barberId: 'raju', start: '21:30', min: 25 })]).blockers).toEqual(['upcoming']); // ≤ t + 30
    expect(check([booking({ barberId: 'raju', start: '21:40', min: 25 })]).close).toBe(true); // > t + 30
  });
});

describe('free near you (§3.5)', () => {
  const now = at('16:00');
  const shop = (
    shopId: string,
    travelMin: number,
    freeAt: string | null,
    distanceKm = 1,
    rating: number | null = null,
  ): NearbyShop => ({
    shopId,
    travelMin,
    distanceKm,
    rating,
    earliestStart: (from) =>
      freeAt === null ? null : Math.max(at(freeAt), Math.ceil(from / minutes(10)) * minutes(10)),
  });

  it('a shop free now but 25 min away ranks below one 8 min away with a 5-min wait', () => {
    const r = rankNearby([shop('far', 25, '16:00'), shop('near', 8, '16:20')], now);
    expect(r.map((x) => [x.shopId, x.score, x.waitMin])).toEqual([
      ['near', 20, 9], // arrive 16:11, seat 16:20
      ['far', 30, 2], // arrive 16:28, seat 16:30
    ]);
    expect(hhmm(r[0]!.leaveBy)).toBe('16:09');
  });

  it('wait and score are whole minutes, rounded up, when now is mid-minute', () => {
    const r = rankNearby([shop('near', 8, '16:20')], now + 5_500);
    expect([r[0]!.score, r[0]!.waitMin]).toEqual([20, 9]); // 19.9 → 20, 8.9 → 9
  });

  it('drops shops past the max distance or with no slot, keeps top 5, tie-breaks travel then rating', () => {
    const shops = [
      shop('out', 2, '16:00', 20),
      shop('closed', 2, null),
      shop('a', 10, '16:30', 1, 4.0),
      shop('b', 10, '16:30', 1, 4.8),
      shop('c', 5, '16:30'),
      ...['d', 'e', 'f'].map((id) => shop(id, 12, '17:00')),
    ];
    expect(rankNearby(shops, now).map((x) => x.shopId)).toEqual(['c', 'b', 'a', 'd', 'e']);
  });
});

describe('nearbyArea (M0-U)', () => {
  const at = (id: string, km: number) => ({ id, km });
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
  it('enough salons within 3 km: just those, nearest first', () => {
    const shops = [at('f', 4), ...[2.5, 0.4, 1, 2, 0.9].map((k, i) => at(`s${i}`, k))];
    expect(ids(nearbyArea(shops, (s) => s.km))).toEqual(['s1', 's4', 's2', 's3', 's0']);
  });
  it('too few within 3 km: the nearest ones beyond fill up to 5, never past 15 km', () => {
    const shops = [at('near', 0.5), at('a', 3.5), at('b', 4.4), at('c', 3.9), at('far', 16)];
    expect(ids(nearbyArea(shops, (s) => s.km))).toEqual(['near', 'a', 'c', 'b']);
    expect(nearbyArea([at('far', 16)], (s) => s.km)).toEqual([]);
  });
});

describe('state machine (§3.3)', () => {
  it('allows the forward journey and side exits only', () => {
    expect(canTransition('confirmed', 'arrived')).toBe(true);
    expect(canTransition('arrived', 'in_service')).toBe(true);
    expect(canTransition('in_service', 'completed')).toBe(true);
    expect(canTransition('confirmed', 'no_show')).toBe(true);
    expect(canTransition('confirmed', 'in_service')).toBe(false); // must be approved as arrived first
    expect(canTransition('completed', 'in_service')).toBe(false);
    expect(isTerminal('no_show')).toBe(true);
    expect(isTerminal('arrived')).toBe(false);
  });
});
