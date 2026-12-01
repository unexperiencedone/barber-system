/**
 * Redis HoldStore (architecture §4, decision T4): 2-minute slot holds and the confirm lock.
 *
 *   hold:{shopId}:{barberId}:{slotStart}  JSON Hold, PX = TTL   one hold per (barber, start)
 *   hold:customer:{customerId}            the hold key above    one hold per customer (formulae §8)
 *   lock:{name}                           random token, PX     released only by its owner
 *
 * If Redis is wiped, nothing permanent is lost: holds simply expire early and confirm re-checks feasibility.
 */
import { defaultParams, type Hold, type HoldStore, type Instant, type Params } from '@barber/core';

/** The few commands we use, so any client (node-redis, a test double) fits. */
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, opts: { PX: number; NX?: true }): Promise<string | null>;
  del(keys: string | string[]): Promise<number>;
  mGet(keys: string[]): Promise<(string | null)[]>;
  scanIterator(opts: { MATCH: string; COUNT: number }): AsyncIterable<string | string[]>;
  eval(script: string, opts: { keys: string[]; arguments: string[] }): Promise<unknown>;
}

const holdKey = (h: Pick<Hold, 'shopId' | 'barberId' | 'slotStart'>) =>
  `hold:${h.shopId}:${h.barberId}:${h.slotStart}`;
const customerKey = (customerId: string) => `hold:customer:${customerId}`;
const UNLOCK =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

export function createRedisHoldStore(redis: RedisLike, p: Params = defaultParams): HoldStore {
  const ttl = p.holdTtlSec * 1000;
  const parse = (v: string | null): Hold | null => (v ? (JSON.parse(v) as Hold) : null);

  async function release(customerId: string) {
    const key = await redis.get(customerKey(customerId));
    if (key && parse(await redis.get(key))?.customerId === customerId) await redis.del(key);
    await redis.del(customerKey(customerId));
  }

  return {
    async acquire(h, now: Instant) {
      const hold: Hold = { ...h, expiresAt: now + ttl };
      const key = holdKey(h);
      const value = JSON.stringify(hold);
      if ((await redis.set(key, value, { PX: ttl, NX: true })) !== 'OK') {
        // taken: fine only if it is this customer's own hold (refresh it)
        if (parse(await redis.get(key))?.customerId !== h.customerId) return null;
        await redis.set(key, value, { PX: ttl });
      }
      const previous = await redis.get(customerKey(h.customerId));
      if (previous && previous !== key && parse(await redis.get(previous))?.customerId === h.customerId)
        await redis.del(previous);
      await redis.set(customerKey(h.customerId), key, { PX: ttl });
      return hold;
    },

    release,

    async active(shopId, now) {
      const keys: string[] = [];
      for await (const k of redis.scanIterator({ MATCH: `hold:${shopId}:*`, COUNT: 200 }))
        keys.push(...(Array.isArray(k) ? k : [k]));
      if (!keys.length) return [];
      return (await redis.mGet(keys)).flatMap((v) => {
        const h = parse(v);
        return h && h.expiresAt > now ? [h] : [];
      });
    },

    async lock(name, ttlMs) {
      const key = `lock:${name}`;
      const token = crypto.randomUUID();
      if ((await redis.set(key, token, { PX: ttlMs, NX: true })) !== 'OK') return null;
      return async () => void (await redis.eval(UNLOCK, { keys: [key], arguments: [token] }));
    },
  };
}

/** Connect node-redis (local Redis or Upstash over rediss://) and adapt it to RedisLike. */
export async function connectRedis(url: string): Promise<RedisLike> {
  const { createClient } = await import('redis');
  const c = createClient({ url });
  c.on('error', (e: unknown) => console.error('[redis]', e instanceof Error ? e.message : e));
  await c.connect();
  return {
    get: (k) => c.get(k),
    set: (k, v, o) =>
      c.set(k, v, { expiration: { type: 'PX', value: o.PX }, ...(o.NX ? { condition: 'NX' as const } : {}) }),
    del: (k) => c.del(k),
    mGet: (k) => c.mGet(k),
    scanIterator: (o) => c.scanIterator(o),
    eval: (s, o) => c.eval(s, o),
  };
}
