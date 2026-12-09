'use client';
/**
 * Wallet stack (Home: Fastest + nearest, Previous bookings). Cards overlap like passes in a wallet: every card's
 * header strip stays visible, one card is open. Tapping a strip opens that card; the server renders each
 * card's head and body, so nothing here knows about times or shops.
 * A card with `href` goes on when its strip is tapped while it is already open (user's sketch, 1 Dec 2026):
 * Fastest + nearest → the salon, Previous bookings → the booking.
 * The open card carries `data-open` (group `card`), so a head can grow in place (kit `growPhoto`). The head is always
 * the same element (the tap target is laid over it, a button or, on the open card, a link), so what's in it can
 * animate between closed and open; swapping the element would rebuild it and jump. The first card opens just after
 * load, with the same motion as a tap.
 */
import { cn } from '@barber/ui';
import Link from 'next/link';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { onPin, PIN_HOT, sendPinPick, type PinHot } from '@/lib/pins';

/** `pin` = the salon's map pin id: hovering the card lifts that pin (components/pin-link.tsx, M0-S). */
export type WalletCard = { key: string; head: ReactNode; body: ReactNode; href?: string; pin?: string };

const strip =
  'flex min-h-tap w-full items-center gap-3 rounded-hero px-4 pt-4 text-left transition-[padding] duration-300';
/** The tap target over a strip: same box as the strip, the strip itself never changes element. */
const tap =
  'absolute inset-0 z-10 rounded-hero active:bg-text/5 focus-visible:outline-2 focus-visible:outline-primary';

export function Wallet({ label, cards }: { label: string; cards: WalletCard[] }) {
  const [open, setOpen] = useState(-1);
  const id = useId();
  useEffect(() => {
    const r = requestAnimationFrame(() => setOpen((o) => (o === -1 ? 0 : o)));
    return () => cancelAnimationFrame(r);
  }, []);
  // laptops (M0-T): picking a salon's pin on the map opens its card here
  const pins = cards.map((c) => c.pin ?? '').join('|');
  useEffect(
    () =>
      onPin<PinHot>(PIN_HOT, ({ id, picked }) => {
        const i = picked && id ? pins.split('|').indexOf(id) : -1;
        if (i >= 0) setOpen(i);
      }),
    [pins],
  );
  // ...and opening a card picks its salon on the map (pin, card, road)
  const choose = (i: number) => {
    setOpen(i);
    const pin = cards[i]?.pin;
    if (pin) sendPinPick(pin);
  };
  return (
    <ol aria-label={label} className="isolate">
      {cards.map((c, i) => {
        const on = i === open;
        return (
          <li
            key={c.key}
            style={{ zIndex: i + 1 }}
            data-open={on || undefined}
            data-pin={c.pin}
            className={cn(
              'group/card relative rounded-hero border border-surface-high shadow-float transition-[color,background-color,box-shadow] duration-300 data-[hot]:ring-2 data-[hot]:ring-primary/50',
              i > 0 && '-mt-6',
              on ? 'bg-mint' : 'bg-surface',
            )}
          >
            {/* a closed card's strip must clear the next card's overlap; an open card's body takes that room */}
            <div className="relative">
              <div id={`${id}-h${i}`} className={cn(strip, on ? 'pb-3' : 'pb-8')}>
                {c.head}
              </div>
              {on && c.href ? (
                <Link href={c.href} aria-labelledby={`${id}-h${i}`} className={tap} />
              ) : (
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={`${id}-${i}`}
                  aria-labelledby={`${id}-h${i}`}
                  onClick={() => choose(i)}
                  className={tap}
                />
              )}
            </div>
            <div
              id={`${id}-${i}`}
              className={cn(
                'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="overflow-hidden" inert={!on}>
                <div className="px-4 pb-9">{c.body}</div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
