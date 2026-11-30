'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@barber/db';

/** Supabase client for client components (sign-in, live subscriptions). */
export const supabaseBrowser = () =>
  createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
