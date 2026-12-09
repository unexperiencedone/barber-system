'use client';
/**
 * The "booked" moment (decision M0-R), a Remotion film (remotion/booked.tsx) played right after Confirm: the thread
 * closes a ring, it fills, our chime rings, ripples and sparks go out, the tick draws, the token and chair time
 * spring in. Fades into the tracker a moment after it ends, or on a tap. Once per booking (sessionStorage).
 * Reduced motion: the finished frame, still, for a few seconds.
 */
import { cn } from '@barber/ui';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { BookedProps } from '@/remotion/booked';

const MotionPlayer = dynamic(() => import('@/components/motion-player').then((m) => m.MotionPlayer), {
  ssr: false,
});

const AFTER_END_MS = 900;
const STILL_MS = 2800;

export function BookedMoment({ bookingId, ...film }: BookedProps & { bookingId: string }) {
  const [phase, setPhase] = useState<'off' | 'on' | 'leaving'>('off');
  const [still, setStill] = useState(false);

  useEffect(() => {
    // the once-only check runs in the timer, so React's dev double effect can't mark it seen before it shows
    const start = setTimeout(() => {
      const key = `sc_booked_${bookingId}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
      } catch {
        // private mode: show it anyway
      }
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setStill(reduced);
      setPhase('on');
      navigator.vibrate?.([14, 70, 28]);
      if (reduced) setTimeout(() => setPhase('leaving'), STILL_MS);
    }, 0);
    return () => clearTimeout(start);
  }, [bookingId]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const t = setTimeout(() => setPhase('off'), 500);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === 'off') return null;
  return (
    <div
      role="status"
      aria-live="assertive"
      aria-label={`Booked. Token ${film.code}. Chair at ${film.chairAt}.`}
      onClick={() => setPhase('leaving')}
      className={cn(
        'fixed inset-0 z-[60] cursor-pointer bg-bg',
        phase === 'leaving' && 'animate-[fade-out_0.5s_var(--ease-glide)_forwards]',
      )}
    >
      <MotionPlayer
        film="booked"
        inputProps={film}
        still={still}
        onEnded={() => setTimeout(() => setPhase('leaving'), AFTER_END_MS)}
      />
    </div>
  );
}
