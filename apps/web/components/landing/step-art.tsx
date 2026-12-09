import { cn } from '@barber/ui';
import { Bike, Check, RefreshCw } from 'lucide-react';
import type { CSSProperties } from 'react';
import { copy } from '@/lib/copy';

/**
 * Small moving pictures for the landing page (M0-Z), one per idea, drawn from the app's own parts so they read as
 * the product, not decoration. Bars grow when their section scrolls in ([data-grow], globals.css); loops stand still
 * for reduced motion (.scene). Made-up salons and times.
 */
const a = copy.landing.art;
const w = (pct: number, delayMs = 0): CSSProperties =>
  ({ '--w': `${pct}%`, '--gd': `${delayMs}ms` }) as CSSProperties;

/** Find: salons ranked by minutes until you're seated. */
export function FindArt() {
  const most = Math.max(...a.find.map((f) => f.min));
  return (
    <ul className="space-y-3">
      {a.find.map((f, i) => (
        <li key={f.name}>
          <div className="mb-1 flex justify-between text-sm">
            <span className={cn('font-semibold', i === 0 && 'text-primary')}>{f.name}</span>
            <span className="text-text-muted tabular-nums">{a.min(f.min)}</span>
          </div>
          <div className="h-2.5 rounded-pill bg-surface-high">
            <div
              data-grow
              className={cn('h-full rounded-pill', i === 0 ? 'bg-primary' : 'bg-border')}
              style={w((f.min / most) * 100, 200 + i * 150)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Book: real free slots, one picked. */
export function BookArt({ slots }: { slots: string[] }) {
  return (
    <div>
      <p className="mb-2 font-label text-xs font-bold tracking-wide text-text-muted uppercase">{a.slots}</p>
      <div className="grid grid-cols-3 gap-2">
        {slots.map((s, i) => (
          <span
            key={s}
            className={cn(
              'flex min-h-10 items-center justify-center gap-1 rounded-md border text-sm font-semibold tabular-nums',
              i === 1
                ? 'scene border-primary bg-primary text-on-primary shadow-float'
                : 'border-border bg-surface text-text',
            )}
          >
            {i === 1 && <Check aria-hidden className="size-3.5 animate-pop [animation-delay:600ms]" />}
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Go: the ride under way; when the shop runs late, "leave by" moves. */
export function GoArt({ leave }: { leave: string }) {
  return (
    <div className="scene space-y-3">
      <div className="relative h-2.5 rounded-pill bg-surface-high">
        <div className="h-full origin-left animate-progress rounded-pill bg-primary" />
        <span className="absolute -top-6 left-[96%] -translate-x-1/2 animate-ride">
          <Bike aria-hidden className="size-5 animate-float text-primary" />
        </span>
      </div>
      <p className="inline-flex animate-breathe items-center gap-1.5 rounded-pill bg-warn-bg px-3 py-1 text-sm font-semibold text-warn">
        <RefreshCw aria-hidden className="size-3.5" />
        {a.late(4)}
      </p>
      <p className="text-lg font-extrabold text-primary tabular-nums">{a.leaveNow(leave)}</p>
    </div>
  );
}

/** For salons: a small Counter Board (the dark board is fine for a small element, [[white-background]]). */
export function CounterArt() {
  const l = copy.lane;
  return (
    <div className="scene rounded-hero bg-board p-4 text-on-board shadow-float">
      <p className="mb-3 flex items-center gap-2 font-label text-xs font-bold tracking-wide uppercase opacity-70">
        <span className="size-2 animate-breathe rounded-pill bg-live" />
        {a.board}
      </p>
      <ul className="space-y-2">
        {a.chairs.map((c, i) => (
          <li key={c.name} className="rounded-card bg-on-board/10 p-3">
            <div className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-pill bg-on-board/15 font-bold">
                {c.name[0]}
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{c.name}</span>
                <span className="block text-xs opacity-70">{l.chair(i + 1)}</span>
              </span>
              <span
                className={cn(
                  'rounded-pill px-2.5 py-0.5 text-xs font-bold',
                  c.left === null ? 'bg-live text-board' : 'bg-on-board/15',
                )}
              >
                {c.left === null ? l.free : l.minLeft(c.left)}
              </span>
            </div>
            {c.left !== null && (
              <div className="mt-2.5 h-1.5 rounded-pill bg-on-board/15">
                <div data-grow className="h-full rounded-pill bg-live" style={w(c.done, 300 + i * 200)} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
