/**
 * Who may do what (decision M0-F). The ONE written privilege list: screens ask `can()` before showing an action,
 * and the database RLS policies (packages/db/supabase/migrations/…_rls.sql) enforce the same rules.
 * Change a row here → change the matching policy in the same commit.
 */

export type Role = 'super_admin' | 'owner' | 'manager' | 'barber' | 'customer';

/** all = anywhere in the shop · own = only the barber's own lane / own records · none = not allowed. */
export type Scope = 'all' | 'own' | 'none';

export type Privilege =
  | 'counter.view' // see the Counter Board
  | 'lane.act' // Start next, Paid & Done, + Service, Chair free, answer the watchdog
  | 'walk_in' // add a walk-in (a barber: into their own lane)
  | 'checkin.approve' // approve "I'm here"
  | 'duty.edit' // breaks and duty periods
  | 'work.view' // the list of services done today (no money)
  | 'cashbook.view' // money: payments, cashbook, day totals
  | 'day.close'
  | 'shop.settings' // prices, services, staff, UPI id, opening hours (M0-E)
  | 'shops.admin'; // onboard / suspend shops

type Row = Record<Exclude<Role, 'super_admin'>, Scope>;
const row = (owner: Scope, manager: Scope, barber: Scope, customer: Scope = 'none'): Row => ({
  owner,
  manager,
  barber,
  customer,
});

/** The privilege list. Super admin may do everything. */
export const PRIVILEGES: Record<Privilege, Row> = {
  'counter.view': row('all', 'all', 'all'),
  'lane.act': row('all', 'all', 'own'),
  walk_in: row('all', 'all', 'own'),
  'checkin.approve': row('all', 'all', 'own'),
  'duty.edit': row('all', 'all', 'own'),
  'work.view': row('all', 'all', 'own'),
  'cashbook.view': row('all', 'all', 'none'), // barbers never see earnings; their settlement is outside the app
  'day.close': row('all', 'all', 'none'),
  'shop.settings': row('all', 'none', 'none'),
  'shops.admin': row('none', 'none', 'none'),
};

/** The signed-in person as seen from one shop. `barberId` is set for barbers (their lane). */
export interface Actor {
  role: Role;
  barberId: string | null;
}

/** What a role may do for a privilege, ignoring the target. */
export const scopeOf = (actor: Actor, p: Privilege): Scope =>
  actor.role === 'super_admin' ? 'all' : PRIVILEGES[p][actor.role];

/**
 * May `actor` use privilege `p`? For lane-scoped privileges pass the lane (`barberId`) being acted on;
 * without a target, `own` counts as allowed (e.g. "may this barber add walk-ins at all?").
 */
export function can(actor: Actor, p: Privilege, target?: { barberId: string | null }): boolean {
  const scope = scopeOf(actor, p);
  if (scope !== 'own' || target === undefined) return scope !== 'none';
  return actor.barberId !== null && target.barberId === actor.barberId;
}

/** Where each role lands after signing in. */
export function dashboardPath(actor: Actor, shopId: string | null): string {
  if (actor.role === 'super_admin') return '/admin/shops';
  if (shopId === null || actor.role === 'customer') return '/';
  return actor.role === 'barber' ? `/shop/${shopId}/me` : `/shop/${shopId}`;
}
