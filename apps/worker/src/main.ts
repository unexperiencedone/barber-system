/** Worker entry: every WORKER_TICK_MS (default 60 s) log which shops this tick would process. */
import { createDb } from '@barber/db';
import { describeTick, shopsToProcess, type ShopRow } from './tick';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY; // worker only: bypasses RLS (§6)
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required (see .env.example)');

const db = createDb(url, key);
const everyMs = Number(process.env.WORKER_TICK_MS ?? 60_000);

async function tick() {
  const { data, error } = await db
    .from('shops')
    .select('id, name, timezone, open_hours')
    .eq('is_active', true);
  if (error) return console.error('[tick] could not load shops:', error.message);
  const shops = data as unknown as ShopRow[];
  const now = Date.now();
  console.log(describeTick(now, shopsToProcess(shops, now), shops.length));
}

console.log(`[worker] tick every ${everyMs / 1000}s`);
await tick();
const timer = setInterval(tick, everyMs);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    clearInterval(timer);
    process.exit(0);
  });
}
