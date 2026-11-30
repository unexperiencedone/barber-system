import { atLocal } from '@barber/core';
import { describe, expect, it } from 'vitest';
import { describeTick, shopsToProcess, type ShopRow } from '../src/tick';

const tz = 'Asia/Kolkata';
const shop = (name: string, hours: [string, string][]): ShopRow => ({
  id: name,
  name,
  timezone: tz,
  open_hours: { tue: hours }, // 1 Dec 2026 is a Tuesday
});
const at = (hhmm: string) => atLocal('2026-12-01', hhmm, tz);

describe('worker tick', () => {
  const shops = [
    shop('day', [['09:00', '21:00']]),
    shop('morning', [['07:00', '12:00']]),
    shop('closed', []),
  ];

  it('processes open shops and shops in the hour after closing', () => {
    expect(shopsToProcess(shops, at('10:00')).map((s) => s.name)).toEqual(['day', 'morning']);
    expect(shopsToProcess(shops, at('12:30')).map((s) => s.name)).toEqual(['day', 'morning']);
    expect(shopsToProcess(shops, at('13:00')).map((s) => s.name)).toEqual(['day']);
    expect(shopsToProcess(shops, at('08:00')).map((s) => s.name)).toEqual(['morning']);
  });

  it('logs a one-line summary', () => {
    expect(describeTick(at('13:00'), [shops[0]!], 3)).toBe(
      '[tick 2026-12-01T07:30:00.000Z] 1/3 shops to process: day',
    );
    expect(describeTick(at('03:00'), [], 3)).toMatch(/0\/3 shops to process$/);
  });
});
