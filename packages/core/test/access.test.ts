import { describe, expect, it } from 'vitest';
import { can, dashboardPath, PRIVILEGES, scopeOf, type Actor, type Privilege } from '../src/access';

const owner: Actor = { role: 'owner', barberId: null };
const manager: Actor = { role: 'manager', barberId: null };
const raju: Actor = { role: 'barber', barberId: 'raju' };
const admin: Actor = { role: 'super_admin', barberId: null };
const customer: Actor = { role: 'customer', barberId: null };

describe('privilege list (M0-F)', () => {
  it('a barber acts only on their own lane', () => {
    for (const p of ['lane.act', 'walk_in', 'checkin.approve', 'duty.edit', 'work.view'] as Privilege[]) {
      expect(can(raju, p, { barberId: 'raju' }), p).toBe(true);
      expect(can(raju, p, { barberId: 'vikash' }), p).toBe(false);
      expect(can(raju, p, { barberId: null }), p).toBe(false);
      expect(can(raju, p), `${p} without a target`).toBe(true);
    }
    expect(can(raju, 'counter.view')).toBe(true);
  });

  it('barbers never see money, close the day or change settings', () => {
    expect(can(raju, 'cashbook.view')).toBe(false);
    expect(can(raju, 'day.close')).toBe(false);
    expect(can(raju, 'shop.settings')).toBe(false);
  });

  it('a manager runs the counter and closes the day, but settings are owner-only', () => {
    expect(can(manager, 'lane.act', { barberId: 'vikash' })).toBe(true);
    expect(can(manager, 'day.close')).toBe(true);
    expect(can(manager, 'cashbook.view')).toBe(true);
    expect(can(manager, 'shop.settings')).toBe(false);
    expect(can(owner, 'shop.settings')).toBe(true);
    expect(can(owner, 'shops.admin')).toBe(false);
  });

  it('super admin may do everything; a customer nothing on the shop side', () => {
    for (const p of Object.keys(PRIVILEGES) as Privilege[]) {
      expect(scopeOf(admin, p)).toBe('all');
      expect(can(customer, p)).toBe(false);
    }
  });

  it('each role lands on its own dashboard', () => {
    expect(dashboardPath(owner, 's1')).toBe('/shop/s1');
    expect(dashboardPath(manager, 's1')).toBe('/shop/s1');
    expect(dashboardPath(raju, 's1')).toBe('/shop/s1/me');
    expect(dashboardPath(admin, null)).toBe('/admin/shops');
    expect(dashboardPath(customer, null)).toBe('/');
    expect(dashboardPath(owner, null)).toBe('/');
  });
});
