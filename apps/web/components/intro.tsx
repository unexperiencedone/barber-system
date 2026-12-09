'use client';
/**
 * Opening films (decision M0-R), made with Remotion (remotion/guide.tsx):
 *   the very first time → the whole guide (~15 s): one line walks through pick → reach → leave → sit; Skip any time,
 *                         "Get started" at the end. Counted separately for the installed app (home-screen PWA), so
 *                         its first launch after download plays the whole guide too;
 *   every later visit   → only the guide's last scene (~3 s), once per visit.
 * A white cover is in the server HTML so nothing flashes before the film; an inline script hides it before paint when
 * this visit already played it, or for people who prefer reduced motion. CSS lifts it after 25 s even if JS fails.
 */
import dynamic from 'next/dynamic';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@barber/ui';
import { cta } from '@/components/kit';
import { copy } from '@/lib/copy';
import { settings } from '@/lib/settings';

const MotionPlayer = dynamic(() => import('@/components/motion-player').then((m) => m.MotionPlayer), {
  ssr: false,
});

const SEEN = 'sc_intro'; // this visit (sessionStorage)
const GUIDED = 'sc_guided'; // ever, in the browser (localStorage)
const GUIDED_APP = 'sc_guided_app'; // ever, in the installed app (same storage as the browser on most phones)
const IN_APP = `(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true)`;
const BEFORE_PAINT = `try{var d=document.documentElement;d.dataset.intro=sessionStorage.getItem('${SEEN}')||matchMedia('(prefers-reduced-motion: reduce)').matches?'off':localStorage.getItem(${IN_APP}?'${GUIDED_APP}':'${GUIDED}')?'brand':'guide'}catch(e){document.documentElement.dataset.intro='off'}`;

const inApp = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true; // iPhone home-screen app
const noop = () => () => {};
const readMode = () => document.documentElement.dataset.intro;

export function Intro() {
  const mode = useSyncExternalStore(noop, readMode, () => undefined);
  const [ended, setEnded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(SEEN, '1');
      localStorage.setItem(GUIDED, '1');
      // seen in the installed app counts for the browser too; seen in the browser still leaves the app's first launch
      if (inApp()) localStorage.setItem(GUIDED_APP, '1');
    } catch {
      // private mode: it plays again next time
    }
    setLeaving(true);
    setTimeout(() => setGone(true), 760);
  }, []);
  const onEnded = useCallback(() => (mode === 'guide' ? setEnded(true) : finish()), [mode, finish]);

  if (gone) return null;
  const film = mode === 'guide' || mode === 'brand' ? mode : null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: BEFORE_PAINT }} />
      <div
        role="dialog"
        aria-label={settings.appName}
        className={cn('intro fixed inset-0 z-[70] bg-bg', leaving && 'intro-leave')}
      >
        {film && <MotionPlayer film={film} inputProps={{ appName: settings.appName }} onEnded={onEnded} />}
        {film === 'guide' && !ended && (
          <button
            type="button"
            onClick={finish}
            className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 min-h-10 rounded-pill bg-surface-high px-4 text-sm font-semibold text-text"
          >
            {copy.motion.skip}
          </button>
        )}
        {film === 'guide' && ended && (
          <div className="absolute inset-x-6 bottom-[calc(2.5rem+env(safe-area-inset-bottom))] mx-auto max-w-sm animate-rise">
            <button type="button" onClick={finish} className={`${cta} w-full`}>
              {copy.motion.start} <ArrowRight aria-hidden className="size-5" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
