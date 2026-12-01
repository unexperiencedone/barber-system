'use client';
/**
 * "+ Add service": its own element right under the booking card (never inside it). Lists only what core says
 * fits before the next customer; core re-checks on submit, so a stale list fails safely with a message.
 */
import { cn } from '@barber/ui';
import { Plus } from 'lucide-react';
import { useState, useTransition } from 'react';
import { addService } from '@/app/(customer)/b/[bookingId]/actions';
import { copy } from '@/lib/copy';

type Option = { id: string; name: string; price: string; minutes: number };

export function AddService({ bookingId, options }: { bookingId: string; options: Option[] }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [pending, start] = useTransition();
  const add = (o: Option) =>
    start(async () => {
      const r = await addService(bookingId, o.id);
      setMsg(
        r.ok
          ? { text: copy.addService.added(o.name), bad: false }
          : { text: r.error === 'not_allowed' ? copy.addService.tooLate : copy.addService.noRoom, bad: true },
      );
      if (r.ok) setOpen(false);
    });

  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-tap w-full items-center justify-center gap-2 rounded-pill border border-dashed border-primary/40 bg-surface font-bold text-primary active:scale-[0.99]"
      >
        <Plus aria-hidden className={cn('size-5 transition-transform', open && 'rotate-45')} />
        {open ? copy.addService.close : copy.addService.button}
      </button>
      {open && (
        <section className="space-y-2 rounded-card bg-surface-low p-3" aria-label={copy.addService.title}>
          <p className="text-xs text-text-muted">{copy.addService.hint}</p>
          {options.length === 0 ? (
            <p className="text-sm font-semibold">{copy.addService.none}</p>
          ) : (
            <ul className="space-y-1.5">
              {options.map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-2"
                >
                  <span>
                    <span className="block font-semibold">{o.name}</span>
                    <span className="font-label text-xs text-text-muted tabular-nums">
                      +{o.minutes} min · {o.price}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => add(o)}
                    className="min-h-tap rounded-md bg-primary px-4 font-bold text-on-primary disabled:opacity-50"
                  >
                    {copy.addService.add}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {msg && (
        <p
          role="status"
          className={cn(
            'rounded-md p-2 text-center text-sm font-semibold',
            msg.bad ? 'bg-late-bg text-late' : 'bg-ok-bg text-ok',
          )}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
