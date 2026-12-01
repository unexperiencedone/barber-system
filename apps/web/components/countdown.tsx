'use client';
/** A ticking m:ss (or h:mm:ss) to `to`. Only shown once a booking exists: before booking, times are clock times. */
import { useEffect, useState } from 'react';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

export function Countdown({ to, className }: { to: number; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <time dateTime={new Date(to).toISOString()} suppressHydrationWarning className={className}>
      {fmt(to - now)}
    </time>
  );
}
