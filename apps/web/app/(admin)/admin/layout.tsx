import type { ReactNode } from 'react';
import { NotAllowed } from '@/components/not-allowed';
import { isSuperAdmin } from '@/lib/access';
import { supabaseServer } from '@/lib/supabase/server';
import { PRIVATE } from '@/lib/seo';

/** Admin view: super admin only (M0-F). */
/** Staff and admin screens: never in search (M0-X). */
export const metadata = PRIVATE;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await isSuperAdmin(await supabaseServer()))) return <NotAllowed signIn="/admin/shops" />;
  return children;
}
