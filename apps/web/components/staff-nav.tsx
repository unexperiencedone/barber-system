import { can, scopeOf, type Actor } from '@barber/core';
import Link from 'next/link';

/** Top navigation for shop staff: only the screens this role may open (M0-F). */
export function StaffNav({ shopId, actor }: { shopId: string; actor: Actor }) {
  const base = `/shop/${shopId}`;
  const links = [
    {
      href: actor.role === 'barber' ? `${base}/me` : base,
      label: actor.role === 'barber' ? 'My day' : 'Dashboard',
      show: true,
    },
    { href: `${base}/counter`, label: 'Counter', show: can(actor, 'counter.view') },
    { href: `${base}/day`, label: 'Duty', show: scopeOf(actor, 'duty.edit') === 'all' },
    { href: `${base}/cashbook`, label: 'Cashbook', show: can(actor, 'cashbook.view') },
    { href: `${base}/settings`, label: 'Settings', show: can(actor, 'shop.settings') },
    { href: '/admin/shops', label: 'All shops', show: can(actor, 'shops.admin') },
  ];
  return (
    <nav className="border-b bg-bg">
      <ul className="flex gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
        {links
          .filter((l) => l.show)
          .map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="flex min-h-tap items-center px-3 font-semibold whitespace-nowrap text-primary"
              >
                {l.label}
              </Link>
            </li>
          ))}
        <li className="ml-auto flex min-h-tap items-center px-3 text-sm text-text-muted capitalize">
          {actor.role.replace('_', ' ')}
        </li>
      </ul>
    </nav>
  );
}
