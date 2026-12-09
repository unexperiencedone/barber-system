'use client';

import { HOME } from '@/lib/routes';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookedMoment } from '@/components/booked-moment';
import { cta } from '@/components/kit';

// client only: whether sound may play depends on the browser (see motion-player)
const MotionPlayer = dynamic(() => import('@/components/motion-player').then((m) => m.MotionPlayer), {
  ssr: false,
});

const BOOKED = { code: 'RPKV', shop: 'Campus Cuts', chairAt: '1:00 AM', leaveAt: '12:55 AM' };

/** Scrub each film, or play the booked moment exactly as it appears after Confirm (with sound). */
export function MotionPreview() {
  const [booked, setBooked] = useState(0);
  const router = useRouter();
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Motion</h1>
          <p className="text-sm text-text-muted">
            Remotion films (apps/web/remotion). Edit them in Studio:{' '}
            <code>pnpm --filter @barber/web motion</code>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={cta}
            onClick={() => {
              for (let i = 0; i <= booked + 1; i++) sessionStorage.removeItem(`sc_booked_preview-${i}`);
              setBooked((n) => n + 1);
            }}
          >
            Play “Booked” moment
          </button>
          <button
            type="button"
            className="min-h-tap rounded-pill px-5 font-bold text-primary ring-1 ring-border"
            onClick={() => {
              sessionStorage.removeItem('sc_intro');
              localStorage.removeItem('sc_guided');
              document.documentElement.dataset.intro = 'guide'; // the pre-paint script only runs on a full load
              router.push(HOME);
            }}
          >
            Replay first-visit guide on Home
          </button>
        </div>
      </header>
      <ul className="grid gap-6 sm:grid-cols-3">
        {(
          [
            ['Guide (first visit)', { film: 'guide', inputProps: { appName: 'SalonChalo' } }],
            ['Brand intro (later visits)', { film: 'brand', inputProps: { appName: 'SalonChalo' } }],
            ['Booked', { film: 'booked', inputProps: BOOKED }],
          ] as const
        ).map(([title, f]) => (
          <li key={title} className="space-y-2">
            <h2 className="font-semibold">{title}</h2>
            <div className="aspect-[540/1170] overflow-hidden rounded-hero bg-bg shadow-float ring-1 ring-border">
              <MotionPlayer {...f} controls />
            </div>
          </li>
        ))}
      </ul>
      {booked > 0 && <BookedMoment key={booked} bookingId={`preview-${booked}`} {...BOOKED} />}
    </main>
  );
}
