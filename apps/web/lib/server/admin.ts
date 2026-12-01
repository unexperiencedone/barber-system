/**
 * Server-only clients that bypass RLS (decision T18): used ONLY after the caller was identified from their own
 * session and `mayRun` approved the command. Never import this from a client component.
 */
import 'server-only';
import { createMemoryHoldStore, type HoldStore, type Live } from '@barber/core';
import { createDb, createSupabaseLive, type Db } from '@barber/db';
import { connectRedis, createRedisHoldStore } from '@barber/db/redis';

const g = globalThis as typeof globalThis & {
  __admin?: Db;
  __live?: Live;
  __holds?: Promise<HoldStore>;
};

export function adminDb(): Db {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('SUPABASE_SECRET_KEY is required for writes (see .env.example)');
  return (g.__admin ??= createDb(url, key));
}

export const live = (): Live => (g.__live ??= createSupabaseLive(adminDb()));

/** Redis when REDIS_URL is set (staging, prod); otherwise in-process memory, fine for one dev server (T4). */
export function holdStore(): Promise<HoldStore> {
  g.__holds ??= process.env.REDIS_URL
    ? connectRedis(process.env.REDIS_URL).then((r) => createRedisHoldStore(r))
    : Promise.resolve(createMemoryHoldStore());
  return g.__holds;
}
