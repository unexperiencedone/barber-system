import { redirect } from 'next/navigation';
import { homeFor } from '@/lib/access';
import { supabaseServer } from '@/lib/supabase/server';
import { PRIVATE } from '@/lib/seo';

/** After staff sign-in: send each role to its own dashboard (owner / barber / super admin). */
export const metadata = PRIVATE; // never in search (M0-X)

export default async function Staff() {
  redirect((await homeFor(await supabaseServer())) ?? '/login?next=/staff');
}
