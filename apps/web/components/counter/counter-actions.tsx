'use client';
/**
 * Counter taps on the client: `useCounter().run(cmd, label)` calls the server, then shows a 5-s Undo bar
 * (architecture §5.2). The board re-renders from the server, so nothing here computes state.
 */
import type { Command } from '@barber/core';
import { Button, cn } from '@barber/ui';
import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from 'react';
import { counterCommand, undoCommand } from '@/app/(shop)/shop/[shopId]/counter/actions';

const UNDO_MS = 5000;
const ERRORS: Record<string, string> = {
  forbidden: 'You cannot do that on this lane.',
  bad_transition: 'That booking has already moved on.',
  outside_window: 'Outside the arrival window. Approve again to override.',
  barber_unavailable: 'That barber is not on duty.',
  no_capacity: 'No free chair for that right now.',
  conflict: 'Someone else changed this. The board is refreshed.',
  undo_expired: 'Too late to undo.',
};

type Toast = { label: string; undo?: string; error?: boolean; at: number };
const Ctx = createContext<{ run: (cmd: Command, label: string) => void; pending: boolean } | null>(null);

export function CounterActions({ shopId, children }: { shopId: string; children: ReactNode }) {
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [toast]);

  const run = (cmd: Command, label: string) =>
    start(async () => {
      const r = await counterCommand(shopId, cmd);
      setToast(
        r.ok
          ? { label, undo: r.undo, at: Date.now() }
          : { label: ERRORS[r.error] ?? 'That did not go through.', error: true, at: Date.now() },
      );
    });

  const undo = (token: string) =>
    start(async () => {
      const r = await undoCommand(token);
      setToast({
        label: r.ok ? 'Undone' : (ERRORS[r.error ?? ''] ?? 'Could not undo'),
        error: !r.ok,
        at: Date.now(),
      });
    });

  return (
    <Ctx.Provider value={{ run, pending }}>
      {children}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-card p-3 shadow-float',
            toast.error ? 'bg-late-bg text-late' : 'bg-board text-on-board',
          )}
        >
          <span className="font-semibold">{toast.label}</span>
          {toast.undo && (
            <Button size="counter" variant="secondary" disabled={pending} onClick={() => undo(toast.undo!)}>
              Undo
            </Button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** A counter button that runs one command. */
export function CommandButton({
  cmd,
  label,
  done,
  variant = 'secondary',
  className,
}: {
  cmd: Command;
  label: ReactNode;
  /** What the Undo bar says after it worked. */
  done: string;
  variant?: 'action' | 'primary' | 'secondary' | 'ghost';
  className?: string;
}) {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('CommandButton needs <CounterActions>');
  return (
    <Button
      size="counter"
      variant={variant}
      className={className}
      disabled={ctx.pending}
      onClick={() => ctx.run(cmd, done)}
    >
      {label}
    </Button>
  );
}

/** + Walk-in: tick services, then seat them on the first free chair (or this barber's lane). */
export function WalkIn({ services }: { services: { id: string; name: string }[] }) {
  const ctx = useContext(Ctx);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  if (!ctx) throw new Error('WalkIn needs <CounterActions>');
  if (!open)
    return (
      <Button size="counter" variant="primary" onClick={() => setOpen(true)}>
        + Walk-in
      </Button>
    );
  return (
    <form
      className="fixed inset-x-4 top-20 z-40 mx-auto max-w-md space-y-3 rounded-card bg-surface p-4 shadow-float"
      onSubmit={(e) => {
        e.preventDefault();
        if (!picked.length) return;
        ctx.run(
          { type: 'walk_in', serviceIds: picked, ...(name.trim() ? { customerName: name.trim() } : {}) },
          'Walk-in seated',
        );
        setOpen(false);
        setPicked([]);
        setName('');
      }}
    >
      <h2 className="text-lg font-bold">Walk-in</h2>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name (optional)"
        aria-label="Customer name"
        className="min-h-tap-counter w-full rounded-md bg-surface-high px-3"
      />
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Services</legend>
        {services.map((s) => {
          const on = picked.includes(s.id);
          return (
            <label
              key={s.id}
              className={cn(
                'flex min-h-tap-counter cursor-pointer items-center justify-center rounded-md px-2 text-center font-semibold',
                on ? 'bg-primary text-on-primary' : 'bg-surface-high',
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() => setPicked((p) => (on ? p.filter((x) => x !== s.id) : [...p, s.id]))}
              />
              {s.name}
            </label>
          );
        })}
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="counter" variant="ghost" onClick={() => setOpen(false)}>
          Close
        </Button>
        <Button type="submit" size="counter" variant="action" disabled={!picked.length || ctx.pending}>
          Seat
        </Button>
      </div>
    </form>
  );
}
