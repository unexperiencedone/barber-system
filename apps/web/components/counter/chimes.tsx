'use client';
/**
 * Counter chimes (§6, and the customer's "I'm on my way"): listens on the shop channel, plays a two-tone chime
 * and shows a toast until someone dismisses it. Browsers block sound until the first tap on the page, so the
 * audio unlocks on any pointer press. The board itself re-renders from the server (LiveRefresh).
 */
import { createSupabaseLive } from '@barber/db';
import type { LiveEvent } from '@barber/core';
import { cn } from '@barber/ui';
import { BellRing, Navigation, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/browser';

type Toast = { id: string; kind: 'overrun' | 'on_way'; text: string };

export function CounterChimes({
  channel,
  names,
  barbers,
}: {
  channel: string;
  /** bookingId → customer name (today's bookings) */
  names: Record<string, string>;
  /** barberId → barber name */
  barbers: Record<string, string>;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const lookup = useRef({ names, barbers });
  useEffect(() => {
    lookup.current = { names, barbers };
  }, [names, barbers]);

  useEffect(() => {
    const unlock = () => {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    };
    window.addEventListener('pointerdown', unlock);
    const live = createSupabaseLive(supabaseBrowser());
    const off = live.subscribe(channel, (e: LiveEvent) => {
      const { names: n, barbers: b } = lookup.current;
      if (e.type === 'watchdog.chime')
        push({
          id: `${e.bookingId}-${e.at}`,
          kind: 'overrun',
          text: `Is ${n[e.bookingId] ?? 'the customer'} still in ${b[e.barberId] ?? 'the'}'s chair?`,
        });
      if (e.type === 'customer.on_way')
        push({
          id: `${e.bookingId}-way`,
          kind: 'on_way',
          text: `${e.customerName || 'A customer'} is on the way${e.etaMin ? `, about ${e.etaMin} min` : ''}`,
        });
    });
    function push(t: Toast) {
      setToasts((all) => (all.some((x) => x.id === t.id) ? all : [...all, t]));
      chime(audio.current);
    }
    return () => {
      off();
      window.removeEventListener('pointerdown', unlock);
    };
  }, [channel]);

  if (!toasts.length) return null;
  return (
    <ul aria-live="assertive" className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md space-y-2">
      {toasts.map((t) => (
        <li
          key={t.id}
          className={cn(
            'flex items-center gap-3 rounded-card p-3 shadow-float',
            t.kind === 'overrun' ? 'bg-late-bg text-late' : 'bg-board text-on-board',
          )}
        >
          {t.kind === 'overrun' ? (
            <BellRing aria-hidden className="size-6 shrink-0" />
          ) : (
            <Navigation aria-hidden className="size-6 shrink-0 text-board-accent" />
          )}
          <span className="flex-1 font-semibold">{t.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
            className="flex size-tap-counter shrink-0 items-center justify-center rounded-pill"
          >
            <X aria-hidden className="size-6" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Two soft tones (E5 → A5). Silent until the page has been tapped once. */
function chime(ctx: AudioContext | null) {
  if (!ctx || ctx.state !== 'running') return;
  [659.25, 880].forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.18;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  });
}
