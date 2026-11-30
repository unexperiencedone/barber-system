/**
 * The signed-in person's role, read from memberships. What each role may do is decided ONLY by
 * `can()` from @barber/core (decision M0-F); the database enforces the same list with RLS.
 */
import 'server-only';
import { dashboardPath, type Actor, type Role } from '@barber/core';
import type { Db } from '@barber/db';
import { cache } from 'react';
import { supabaseServer } from './supabase/server';

type Membership = { role: Role; shop_id: string | null; barber_id: string | null };
const RANK: Role[] = ['super_admin', 'owner', 'manager', 'barber', 'customer'];
const byRank = (a: Membership, b: Membership) => RANK.indexOf(a.role) - RANK.indexOf(b.role);

async function memberships(db: Db): Promise<Membership[] | null> {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db
    .from('memberships')
    .select('role, shop_id, barber_id')
    .eq('user_id', auth.user.id);
  return [...(data ?? [])].sort(byRank);
}

/** The visitor as seen from one shop: super admin, or their highest role there. Null = signed out or not staff. */
export async function actorFor(db: Db, shopId: string): Promise<Actor | null> {
  const ms = await memberships(db);
  const m = ms?.find((x) => x.role === 'super_admin' || (x.shop_id === shopId && x.role !== 'customer'));
  return m ? { role: m.role, barberId: m.barber_id } : null;
}

export const isSuperAdmin = async (db: Db) =>
  (await memberships(db))?.some((m) => m.role === 'super_admin') ?? false;

/** Where a signed-in person lands: their dashboard (staff / admin) or Home. Null = signed out. */
export async function homeFor(db: Db): Promise<string | null> {
  const ms = await memberships(db);
  if (!ms) return null;
  const m = ms[0];
  return m ? dashboardPath({ role: m.role, barberId: m.barber_id }, m.shop_id) : '/';
}

/** `actorFor` for the current request, deduplicated so the layout and the page share one lookup. */
export const currentActor = cache(async (shopId: string) => actorFor(await supabaseServer(), shopId));
