'use client';

import { useState, type ReactNode } from 'react';

/** Wait (M0-Q2): keeping the booking needs no command, so the choice card just closes on this screen. */
export function Dismissible({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <section className="space-y-2 rounded-card bg-warn-bg p-4">
      {children}
      <button type="button" onClick={() => setOpen(false)} className={className}>
        {label}
      </button>
    </section>
  );
}
