'use client';
import { HOME } from '@/lib/routes';
import { CalendarCheck, Store, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@barber/ui';
import { copy } from '@/lib/copy';

/** Three tabs (decision M0-O): the map is Home's List / Map switch, not a tab of its own. */
const TABS = [
  { href: HOME, label: copy.nav.home, icon: Store },
  { href: '/bookings', label: copy.nav.bookings, icon: CalendarCheck },
  { href: '/account', label: copy.nav.account, icon: User },
];

/** Stack screens (shop, booking steps) have their own bottom dock instead of tabs, as in the Stitch shells. */
const STACK = ['/s/', '/book/', '/b/']; // stack screens + the full-screen booking map

export function BottomNav() {
  const path = usePathname();
  if (STACK.some((p) => path.startsWith(p))) return null;
  return (
    <nav className="bar-blur fixed inset-x-0 bottom-0 z-30 lg:hidden pb-[env(safe-area-inset-bottom)] shadow-sheet">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-3 items-center">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === HOME ? path === HOME || path.startsWith('/map') : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-tap flex-col items-center justify-center gap-0.5 font-label text-xs',
                  active ? 'font-bold text-primary' : 'text-text-muted hover:text-text',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-pill',
                    active && 'bg-ok-bg',
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
