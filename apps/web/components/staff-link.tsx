'use client';

import { cn } from '@barber/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** A staff navigation link that knows when it is the open screen (bottom tabs on phones and tablets, icon rail on laptops). */
export function StaffLink({
  href,
  exact,
  variant,
  children,
}: {
  href: string;
  exact?: boolean;
  variant: 'tab' | 'rail';
  children: ReactNode;
}) {
  const path = usePathname();
  const on = exact ? path === href : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={cn(
        variant === 'tab'
          ? 'group flex min-h-tap flex-col items-center justify-center gap-0.5 font-label text-xs whitespace-nowrap'
          : 'flex w-20 flex-col items-center gap-1 rounded-card py-2.5 font-semibold transition-colors',
        variant === 'tab' && (on ? 'font-bold text-primary' : 'text-text-muted hover:text-text'),
        variant === 'rail' &&
          (on ? 'bg-ok-bg text-primary' : 'text-text-muted hover:bg-surface-low hover:text-text'),
      )}
    >
      {children}
    </Link>
  );
}
