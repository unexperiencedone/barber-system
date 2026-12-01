/**
 * Worker entry (architecture §5.3, D2): every WORKER_TICK_MS (60 s) process each shop that is open or closed
 * less than 60 min ago (T15). Ticks never overlap: the next one is scheduled when the last finishes.
 */
import { createMemoryLive } from '@barber/core';
import { createDb, createSupabaseLive } from '@barber/db';
import { connectRedis, createRedisHoldStore } from '@barber/db/redis';
import { processShop, type Deps } from './process';
import { createPushSender } from './push';
import { describeTick, shopsToProcess, type ShopRow } from './tick';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY; // worker only: bypasses RLS (§6)
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required (see .env.example)');

const db = createDb(url, key);
const everyMs = Number(process.env.WORKER_TICK_MS ?? 60_000);
const vapid = {
  publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '',
  privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
  subject: process.env.VAPID_SUBJECT ?? '',
};

const deps: Deps = {
  db,
  live: process.env.WORKER_DRY_LIVE ? createMemoryLive() : createSupabaseLive(db),
  holds: process.env.REDIS_URL ? createRedisHoldStore(await connectRedis(process.env.REDIS_URL)) : null,
  push: vapid.publicKey && vapid.privateKey && vapid.subject ? createPushSender(db, vapid) : null,
};

async function tick() {
  const { data, error } = await db
    .from('shops')
    .select('id, name, timezone, open_hours')
    .eq('is_active', true);
  if (error) return console.error('[tick] could not load shops:', error.message);
  const shops = data as unknown as ShopRow[];
  const now = Date.now();
  const due = shopsToProcess(shops, now);
  console.log(describeTick(now, due, shops.length));
  for (const shop of due) {
    try {
      const r = await processShop(deps, shop, now);
      if (r.commands || r.failed || r.pushes || r.chimes || r.closed) console.log(`[tick] ${shop.name}:`, r);
    } catch (e) {
      console.error(`[tick] ${shop.name} failed:`, e instanceof Error ? e.message : e);
    }
  }
}

console.log(
  `[worker] tick every ${everyMs / 1000}s · holds: ${deps.holds ? 'redis' : 'none'} · push: ${deps.push ? 'on' : 'off (no VAPID keys)'}`,
);
let timer: NodeJS.Timeout | undefined;
const loop = async () => {
  await tick();
  timer = setTimeout(loop, everyMs);
};
await loop();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    clearTimeout(timer);
    process.exit(0);
  });
}
