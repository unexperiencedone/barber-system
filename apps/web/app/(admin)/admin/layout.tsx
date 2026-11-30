import type { ReactNode } from 'react';
import { NotAllowed } from '@/components/not-allowed';
import { isSuperAdmin } from '@/lib/access';
import { supabaseServer } from '@/lib/supabase/server';

/** Admin view: super admin only (M0-F). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await isSuperAdmin(await supabaseServer()))) return <NotAllowed signIn="/admin/shops" />;
  return children;
}
