import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export type Db = SupabaseClient<Database>;

/** A typed Supabase client. The web app uses @supabase/ssr instead; the worker passes the secret key. */
export const createDb = (url: string, key: string): Db =>
  createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
