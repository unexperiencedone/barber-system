import { can, scopeOf, type Actor } from '@barber/core';
import {
  Building2,
  CalendarClock,
  LayoutDashboard,
  MonitorCheck,
  Settings,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { StaffLink } from '@/components/staff-link';

/**
 * Navigation for shop staff: only the screens this role may open (M0-F). Phones and tablets get a bottom tab bar
 * with icons, in thumb reach (M0-V); laptops get a slim icon rail on the left (M0-Q, the Fresha web pattern).
 */
export function StaffNav({ shopId, actor }: { shopId: string; actor: Actor }) {
  const base = `/shop/${shopId}`;
  const links: { href: string; label: string; icon: LucideIcon; show: boolean; exact?: boolean }[] = [
    {
      href: actor.role === 'barber' ? `${base}/me` : base,
      label: actor.role === 'barber' ? 'My day' : 'Dashboard',
      icon: actor.role === 'barber' ? User : LayoutDashboard,
      show: true,
      exact: true,
    },
    { href: `${base}/counter`, label: 'Counter', icon: MonitorCheck, show: can(actor, 'counter.view') },
    { href: `${base}/day`, label: 'Duty', icon: CalendarClock, show: scopeOf(actor, 'duty.edit') === 'all' },
    { href: `${base}/cashbook`, label: 'Cashbook', icon: Wallet, show: can(actor, 'cashbook.view') },
    { href: `${base}/settings`, label: 'Settings', icon: Settings, show: can(actor, 'shop.settings') },
    { href: '/admin/shops', label: 'All shops', icon: Building2, show: can(actor, 'shops.admin') },
  ];
  const shown = links.filter((l) => l.show);
  const role = actor.role.replace('_', ' ');
  return (
    <>
      <nav
        aria-label="Shop"
        className="bar-blur fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] shadow-sheet lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-2xl auto-cols-fr grid-flow-col items-center">
          {shown.map(({ href, label, icon: Icon, exact }) => (
            <li key={href}>
              <StaffLink href={href} exact={exact} variant="tab">
                <span className="flex h-7 w-12 items-center justify-center rounded-pill transition-colors group-aria-[current=page]:bg-ok-bg">
                  <Icon aria-hidden className="size-5" />
                </span>
                {label}
              </StaffLink>
            </li>
          ))}
        </ul>
      </nav>
      <nav
        aria-label="Shop"
        className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col items-center gap-1 border-r border-border bg-surface py-4 lg:flex"
      >
        {shown.map(({ href, label, icon: Icon, exact }) => (
          <StaffLink key={href} href={href} exact={exact} variant="rail">
            <Icon aria-hidden className="size-5" />
            <span className="text-[11px]">{label}</span>
          </StaffLink>
        ))}
        <span className="mt-auto px-2 text-center text-[11px] text-text-muted capitalize">{role}</span>
      </nav>
    </>
  );
}
