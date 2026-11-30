import { redirect } from 'next/navigation';
import { homeFor } from '@/lib/access';
import { supabaseServer } from '@/lib/supabase/server';

/** After staff sign-in: send each role to its own dashboard (owner / barber / super admin). */
export default async function Staff() {
  redirect((await homeFor(await supabaseServer())) ?? '/login?next=/staff');
}
