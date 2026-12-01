import { cn } from '@barber/ui';
import { ArrowLeft, User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { copy } from '@/lib/copy';
import { LocateButton } from '@/components/locate-button';

/** Small building blocks shared by the customer screens (Stitch "Electric Mint" system). */

/** Live indicator: a dot with a soft ping (still when the user prefers reduced motion). */
export function PulseDot({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('relative flex size-2.5 shrink-0', className)}>
      <span className="absolute inline-flex size-full animate-ping rounded-pill bg-primary opacity-60 motion-reduce:animate-none" />
      <span className="relative inline-flex size-2.5 rounded-pill bg-primary" />
    </span>
  );
}

type Tone = 'ok' | 'warn' | 'late' | 'live' | 'neutral' | 'primary';
const TONE: Record<Tone, string> = {
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  late: 'bg-late-bg text-late',
  live: 'bg-live text-on-live',
  neutral: 'bg-surface-high text-text-muted',
  primary: 'bg-primary text-on-primary',
};

/** Rounded status chip with Space Grotesk caps, as in the Stitch labels. Colour is never the only signal: it has text. */
export function Pill({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 font-label text-[11px] font-bold tracking-wide uppercase',
        TONE[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Small section label (Space Grotesk, caps). */
export function Label({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn('font-label text-[11px] font-bold tracking-wider text-text-muted uppercase', className)}
      {...props}
    />
  );
}

/** Home top bar: location pill (tap to locate), alerts bell and the account button. */
/** The person's Google profile photo in a ring, or a plain person icon when signed out or without a photo. */
export function Avatar({
  photo,
  size = 36,
  className,
}: {
  photo?: string | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-pill bg-board text-on-board ring-2 ring-board-accent',
        className,
      )}
    >
      {photo ? (
        <Image src={photo} alt="" width={size} height={size} className="size-full object-cover" />
      ) : (
        <User aria-hidden className="size-1/2" />
      )}
    </span>
  );
}

export function HomeBar({
  location,
  photo,
}: {
  location: { area: string; detail: string; precise: boolean; named: boolean };
  photo?: string | null;
}) {
  return (
    <header className="flex items-center justify-between gap-2">
      <LocateButton {...location} />
      <span className="flex items-center gap-1">
        <Link href="/account" aria-label={copy.account} className="flex size-tap items-center justify-center">
          <Avatar photo={photo} />
        </Link>
      </span>
    </header>
  );
}

/** Stack-screen header (C2, C3, C4, tracker): back, title, account. Sticky with a blur. */
export function StackBar({ back, title, right }: { back: string; title: string; right?: ReactNode }) {
  return (
    <header className="bar-blur sticky top-0 z-20 -mx-4 mb-2 flex h-16 items-center justify-between gap-2 px-4 shadow-[0_1px_8px_rgb(0_0_0/0.04)]">
      <span className="flex min-w-0 items-center gap-1">
        <Link
          href={back}
          aria-label={copy.back}
          className="-ml-2 flex size-tap shrink-0 items-center justify-center rounded-pill hover:bg-surface-high"
        >
          <ArrowLeft aria-hidden className="size-6" />
        </Link>
        <h1 className="truncate text-xl font-bold">{title}</h1>
      </span>
      {right ?? (
        <Link href="/account" aria-label={copy.account} className="flex size-tap items-center justify-center">
          <span className="flex size-8 items-center justify-center rounded-pill bg-primary text-on-primary shadow-card">
            <User aria-hidden className="size-4" />
          </span>
        </Link>
      )}
    </header>
  );
}

/** Fixed bottom drawer for a screen's main action (C2, C3, C4). Stack screens hide the tab bar. */
export function Dock({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="bar-blur fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] shadow-sheet">
      <div className={cn('mx-auto max-w-md px-4 py-3', className)}>{children}</div>
    </div>
  );
}

/** Google Maps directions to a shop (opens the Maps app on phones). */
export const directionsUrl = (at: { lat: number; lng: number }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lng}`;
