/**
 * 2-minute slot holds (formulae §8): one active hold per customer. Redis implements this in M2 (decision T4);
 * the in-memory store here backs tests and local development.
 */
import { defaultParams, type Params } from './config';
import type { Instant } from './time';
import type { Hold } from './types';

export interface HoldStore {
  /** Take a hold. Fails if another customer holds (barber, start). Replaces the customer's previous hold. */
  acquire(h: Omit<Hold, 'expiresAt'>, now: Instant): Promise<Hold | null>;
  release(customerId: string): Promise<void>;
  active(shopId: string, now: Instant): Promise<Hold[]>;
  /**
   * Short mutex around "re-check + insert" (architecture §5.1). Returns a release function, or null if someone
   * else holds it. Scoped per shop, not per barber: chairs and stations are shared, so two "any barber" confirms
   * at one shop must not interleave.
   */
  lock(name: string, ttlMs: number): Promise<(() => Promise<void>) | null>;
}

export function createMemoryHoldStore(p: Params = defaultParams): HoldStore {
  let holds: Hold[] = [];
  const locks = new Set<string>();
  const live = (now: Instant) => (holds = holds.filter((h) => h.expiresAt > now));
  return {
    async acquire(h, now) {
      const taken = live(now).some(
        (x) => x.barberId === h.barberId && x.slotStart === h.slotStart && x.customerId !== h.customerId,
      );
      if (taken) return null;
      const hold = { ...h, expiresAt: now + p.holdTtlSec * 1000 };
      holds = [...holds.filter((x) => x.customerId !== h.customerId), hold];
      return hold;
    },
    async release(customerId) {
      holds = holds.filter((x) => x.customerId !== customerId);
    },
    async active(shopId, now) {
      return live(now).filter((x) => x.shopId === shopId);
    },
    async lock(name) {
      if (locks.has(name)) return null;
      locks.add(name);
      return async () => void locks.delete(name);
    },
  };
}
