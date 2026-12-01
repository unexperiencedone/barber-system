'use client';

import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { copy } from '@/lib/copy';

/** Seconds left on the 2-minute hold (formulae §8). Display only: the server decides at confirm time. */
export function HoldTimer({ until }: { until: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <p
      className="flex items-center justify-center gap-1.5 text-xs text-text-muted tabular-nums"
      aria-live="polite"
    >
      <Lock aria-hidden className="size-3.5 text-primary" />
      {left > 0 ? copy.booking.holdLeft(mmss) : copy.booking.holdOver}
    </p>
  );
}
