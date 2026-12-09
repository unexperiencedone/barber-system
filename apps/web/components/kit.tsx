import { cn } from '@barber/ui';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { copy } from '@/lib/copy';
import { AccountButton, type Who } from '@/components/account-button';
import { LocateButton, type Place } from '@/components/locate-button';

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

/** Home top bar on phones: where we rank from (tap to locate) and the account spot. Laptops have both in TopNav. */
export function HomeBar({ location, who }: { location: Place; who: Who }) {
  return (
    <header className="flex items-center justify-between gap-2 lg:hidden">
      <LocateButton {...location} auto />
      <AccountButton who={who} />
    </header>
  );
}

/** Stack-screen header (C2, C3, C4, tracker): back, title, account. Sticky with a blur. */
export function StackBar({ back, title, right }: { back: string; title: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-4 mb-2 flex h-16 items-center justify-between gap-2 px-4 shadow-[0_1px_8px_rgb(0_0_0/0.04)] max-lg:bar-blur lg:static lg:mx-0 lg:mb-4 lg:px-0 lg:shadow-none">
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
      <span className="lg:hidden">{right ?? <AccountButton size={32} compact />}</span>
    </header>
  );
}

/** Fixed bottom drawer for a screen's main action (C2, C3, C4). Stack screens hide the tab bar. */
export function Dock({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] shadow-sheet max-lg:bar-blur lg:static lg:mt-6 lg:pb-0 lg:shadow-none">
      <div className={cn('mx-auto max-w-md px-4 py-3 lg:max-w-none lg:px-0', className)}>{children}</div>
    </div>
  );
}

/** Google Maps directions to a shop (opens the Maps app on phones). */
export const directionsUrl = (at: { lat: number; lng: number }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lng}`;

/**
 * The one primary button (decision M0-Q, borrowed from Fresha / Uber): a mint pill with an arrow, pressed in a little
 * on tap. Every step of booking ends with it, so people learn it once.
 */
export const cta =
  'flex min-h-tap shrink-0 items-center justify-center gap-2 rounded-pill bg-primary px-6 font-bold text-on-primary shadow-glow transition-transform duration-150 ease-[var(--ease-spring)] active:scale-[0.96] disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';

/** The bar at the bottom of every booking step: what it costs on the left, the next step on the right. */
export function BookingBar({
  total,
  meta,
  note,
  children,
}: {
  total: string;
  meta: ReactNode;
  /** One quiet line under the bar (e.g. the hold timer). */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dock className="space-y-1.5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-2xl leading-tight font-bold tabular-nums">{total}</p>
          <p className="truncate text-xs text-text-muted tabular-nums">{meta}</p>
        </div>
        {children}
      </div>
      {note}
    </Dock>
  );
}

/**
 * How a choice looks everywhere (services, times): picked = mint outline and a tick, not picked = a "+" (or an empty
 * ring for one-of choices like a time). The tick springs in.
 */
export function PickMark({ on, one = false }: { on: boolean; one?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-pill transition-colors duration-200',
        on
          ? 'bg-primary text-on-primary'
          : one
            ? 'ring-2 ring-border ring-inset'
            : 'bg-surface-high text-text',
      )}
    >
      {on ? (
        <Check className="size-4 animate-pop" strokeWidth={3} />
      ) : (
        !one && <Plus className="size-4" strokeWidth={2.5} />
      )}
    </span>
  );
}

/** The card around a choice: a hairline when free, a mint outline when picked. */
export const pickCard = (on: boolean) =>
  cn(
    'rounded-card bg-surface transition-[box-shadow,background-color] duration-200 active:scale-[0.99]',
    on ? 'bg-ok-bg/50 ring-2 ring-primary ring-inset' : 'ring-1 ring-border ring-inset',
  );

/** Wallet cards: one photo per card (user, 5 Dec 2026), small on a closed strip, growing into the big one when its
 * card opens (the Wallet marks the open card `data-open`, group `card`). */
export const growPhoto =
  'size-11 rounded-[14px] transition-[width,height,border-radius] duration-300 ease-[var(--ease-glide)] group-data-open/card:size-20 group-data-open/card:rounded-card motion-reduce:transition-none';
