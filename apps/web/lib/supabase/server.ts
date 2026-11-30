import { createServerClient } from '@supabase/ssr';
import type { Database } from '@barber/db';
import { cookies } from 'next/headers';

/** Supabase client for server components and server actions. Uses the visitor's session, so RLS applies (§6). */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // called from a server component: the proxy refreshes the session instead
          }
        },
      },
    },
  );
}
