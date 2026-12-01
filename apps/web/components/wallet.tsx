'use client';
/**
 * Wallet stack (Home: Fastest + nearest, Previous bookings). Cards overlap like passes in a wallet: every card's
 * header strip stays visible, one card is open. Tapping a strip opens that card; the server renders each
 * card's head and body, so nothing here knows about times or shops.
 */
import { cn } from '@barber/ui';
import { useId, useState, type ReactNode } from 'react';

export type WalletCard = { key: string; head: ReactNode; body: ReactNode };

export function Wallet({ label, cards }: { label: string; cards: WalletCard[] }) {
  const [open, setOpen] = useState(0);
  const id = useId();
  return (
    <ol aria-label={label} className="isolate">
      {cards.map((c, i) => {
        const on = i === open;
        return (
          <li
            key={c.key}
            style={{ zIndex: i + 1 }}
            className={cn(
              'relative rounded-hero border border-surface-high shadow-float transition-colors duration-300',
              i > 0 && '-mt-6',
              on ? 'bg-mint' : 'bg-surface',
            )}
          >
            <button
              type="button"
              aria-expanded={on}
              aria-controls={`${id}-${i}`}
              onClick={() => setOpen(i)}
              className={cn(
                'flex min-h-tap w-full items-center gap-3 rounded-hero px-4 pt-4 text-left transition-[padding] duration-300',
                // a closed card's strip must clear the next card's overlap; an open card's body takes that room
                on ? 'pb-3' : 'pb-8',
              )}
            >
              {c.head}
            </button>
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
