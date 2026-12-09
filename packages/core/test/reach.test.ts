import { describe, expect, it } from 'vitest';
import { reachRing } from '../src/reach';

const trip = (distanceKm: number, travelMin: number) => ({ distanceKm, travelMin });

describe('reachRing (map ring)', () => {
  it('smallest step with enough salons; edge = the farthest of them', () => {
    // 2 min holds only 2 salons; 5 min holds 4, the farthest 1.1 km away
    const trips = [trip(0.2, 1), trip(0.4, 2), trip(0.9, 4), trip(1.1, 5), trip(3, 12)];
    expect(reachRing(trips)).toEqual({ minutes: 5, km: 1.1 });
  });
  it('null when no step holds enough salons', () => {
    expect(reachRing([trip(0.2, 1), trip(5, 30)])).toBeNull();
    expect(reachRing([])).toBeNull();
  });
});
