import { describe, expect, it } from 'vitest';
import { createRedisHoldStore, type RedisLike } from '../src/holds-redis';

/** Just enough Redis for the store, with a controllable clock for PX expiry. */
function fakeRedis() {
  let clock = 0;
  const data = new Map<string, { v: string; exp: number }>();
  const live = (k: string) => {
    const e = data.get(k);
    if (e && e.exp <= clock) data.delete(k);
    return data.get(k);
  };
  const redis: RedisLike = {
    async get(k) {
      return live(k)?.v ?? null;
    },
    async set(k, v, o) {
      if (o.NX && live(k)) return null;
      data.set(k, { v, exp: clock + o.PX });
      return 'OK';
    },
    async del(keys) {
      return [keys].flat().filter((k) => data.delete(k)).length;
    },
    async mGet(keys) {
      return keys.map((k) => live(k)?.v ?? null);
    },
    async *scanIterator({ MATCH }) {
      const re = new RegExp(`^${MATCH.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
      yield [...data.keys()].filter((k) => live(k) && re.test(k));
    },
    async eval(_s, { keys, arguments: [token] }) {
      if (live(keys[0]!)?.v === token) return data.delete(keys[0]!) ? 1 : 0;
      return 0;
    },
  };
  return { redis, tick: (ms: number) => (clock += ms) };
}

const h = { shopId: 's', barberId: 'raju', slotStart: 1000, customerId: 'c1' };

describe('redis hold store', () => {
  it('one hold per (barber, start); the holder can refresh it; it expires after the TTL', async () => {
    const { redis, tick } = fakeRedis();
    const store = createRedisHoldStore(redis);
    expect(await store.acquire(h, 0)).toMatchObject({ expiresAt: 120_000 });
    expect(await store.acquire({ ...h, customerId: 'c2' }, 0)).toBeNull();
    expect(await store.acquire(h, 10)).not.toBeNull();
    tick(120_001);
    expect(await store.acquire({ ...h, customerId: 'c2' }, 120_001)).not.toBeNull();
  });

  it('one hold per customer: a new pick replaces the old one, release clears it', async () => {
    const { redis } = fakeRedis();
    const store = createRedisHoldStore(redis);
    await store.acquire(h, 0);
    await store.acquire({ ...h, slotStart: 2000 }, 0);
    expect((await store.active('s', 0)).map((x) => x.slotStart)).toEqual([2000]);
    await store.release('c1');
    expect(await store.active('s', 0)).toEqual([]);
  });

  it('active lists only this shop', async () => {
    const { redis } = fakeRedis();
    const store = createRedisHoldStore(redis);
    await store.acquire(h, 0);
    await store.acquire({ ...h, shopId: 't', customerId: 'c3' }, 0);
    expect((await store.active('s', 0)).map((x) => x.customerId)).toEqual(['c1']);
  });

  it('lock: exclusive, released only by its owner', async () => {
    const { redis } = fakeRedis();
    const store = createRedisHoldStore(redis);
    const release = await store.lock('shop:s', 5000);
    expect(await store.lock('shop:s', 5000)).toBeNull();
    await release!();
    expect(await store.lock('shop:s', 5000)).not.toBeNull();
  });
});
