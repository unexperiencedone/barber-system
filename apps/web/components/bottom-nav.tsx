'use client';
import { CalendarCheck, Home, Map, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@barber/ui';
import { copy } from '@/lib/copy';

const TABS = [
  { href: '/', label: copy.nav.home, icon: Home },
  { href: '/map', label: copy.nav.maps, icon: Map },
  { href: '/bookings', label: copy.nav.bookings, icon: CalendarCheck },
  { href: '/account', label: copy.nav.account, icon: User },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t bg-bg pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-tap flex-col items-center justify-center gap-0.5 text-xs font-semibold',
                  active ? 'text-primary' : 'text-text-muted',
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
