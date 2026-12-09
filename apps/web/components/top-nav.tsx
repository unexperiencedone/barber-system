'use client';
/**
 * Laptop and monitor navigation (≥ 1024 px, decisions M0-P, M0-S): wordmark, where we rank from (location pill),
 * the same places as the phone's bottom tabs, and the account photo or Log in / Sign up. Phones keep the bottom tabs (BottomNav); stack screens keep their own back bar.
 */
import { HOME } from '@/lib/routes';
import { cn } from '@barber/ui';
import { CalendarCheck, Scissors, Store } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountButton, type Who } from '@/components/account-button';
import { LocateButton, type Place } from '@/components/locate-button';
import { copy } from '@/lib/copy';
import { settings } from '@/lib/settings';

const LINKS = [
  { href: HOME, label: copy.nav.home, icon: Store },
  { href: '/bookings', label: copy.nav.bookings, icon: CalendarCheck },
];

export function TopNav({ who, location }: { who: Who; location: Place }) {
  const path = usePathname();
  if (path.startsWith('/b/')) return null; // the tracker is a full-screen map with its own back button
  return (
    <header className="bar-blur sticky top-0 z-30 hidden border-b border-border lg:block">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
        <Link href={HOME} className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-pill bg-primary text-on-primary">
            <Scissors aria-hidden className="size-4" />
          </span>
          {settings.appName}
        </Link>
        <LocateButton {...location} pill />
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active = href === HOME ? path === HOME || path.startsWith('/map') : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-pill px-4 text-sm font-semibold transition-colors',
                  active ? 'bg-ok-bg text-primary' : 'text-text-muted hover:bg-surface-low hover:text-text',
                )}
              >
                <Icon aria-hidden className="size-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <AccountButton who={who} />
      </div>
    </header>
  );
}
