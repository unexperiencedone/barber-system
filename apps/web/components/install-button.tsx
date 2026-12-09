'use client';
/**
 * Install SalonChalo (M0-W). Chrome and Edge (Android, laptops) hand us their real install prompt
 * (`beforeinstallprompt`, caught before hydration by INSTALL_CATCHER in the root layout); iPhones have no prompt,
 * so they get the two Safari steps; any other browser gets the menu steps. Inside the installed app it turns into
 * "Open" (or nothing, with `hideInApp`).
 */
import { HOME } from '@/lib/routes';
import { Button, cn } from '@barber/ui';
import { Check, Download, EllipsisVertical, Share, SquarePlus, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { copy } from '@/lib/copy';
import { INSTALL_READY as READY } from '@/lib/install';
import { settings } from '@/lib/settings';

type PromptEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
declare global {
  interface Window {
    __installPrompt?: PromptEvent | null;
    __installed?: boolean;
  }
}

type Mode = 'server' | 'app' | 'done' | 'prompt' | 'ios' | 'other';

function mode(): Mode {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (matchMedia('(display-mode: standalone)').matches || nav.standalone) return 'app';
  if (window.__installed) return 'done';
  if (window.__installPrompt) return 'prompt';
  const ua = nav.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ? 'ios' : 'other';
}

function subscribe(changed: () => void) {
  const standalone = matchMedia('(display-mode: standalone)');
  addEventListener(READY, changed);
  standalone.addEventListener('change', changed);
  return () => {
    removeEventListener(READY, changed);
    standalone.removeEventListener('change', changed);
  };
}

export function InstallButton({ hideInApp = false, className }: { hideInApp?: boolean; className?: string }) {
  const m = useSyncExternalStore(subscribe, mode, () => 'server' as const);
  const [steps, setSteps] = useState(false);
  const name = settings.appName;

  if (m === 'app')
    return hideInApp ? null : (
      <Button asChild size="counter" className={className}>
        <Link href={HOME}>{copy.install.open(name)}</Link>
      </Button>
    );
  if (m === 'done')
    return (
      <p className={cn('flex animate-rise items-center gap-2 font-semibold text-primary', className)}>
        <Check aria-hidden className="size-5 animate-pop" strokeWidth={3} />
        {copy.install.done}
      </p>
    );

  const install = async () => {
    const e = window.__installPrompt;
    if (!e) return setSteps(true); // no prompt (iPhone, Firefox, or Chrome said no): show the steps
    await e.prompt();
    const { outcome } = await e.userChoice;
    window.__installPrompt = null; // a prompt works once
    if (outcome === 'accepted') window.__installed = true;
    dispatchEvent(new Event(READY));
  };

  return (
    <div className={cn('space-y-3', className)}>
      <Button size="counter" onClick={install} aria-expanded={m === 'prompt' ? undefined : steps}>
        <Download aria-hidden />
        {copy.install.cta(name)}
      </Button>
      {steps && (m === 'ios' || m === 'other') && <Steps ios={m === 'ios'} onClose={() => setSteps(false)} />}
    </div>
  );
}

const ICONS: Record<string, LucideIcon> = {
  share: Share,
  menu: EllipsisVertical,
  add: SquarePlus,
  ok: Check,
};

/** The manual way, numbered, with the icon the person will see on their own screen. */
function Steps({ ios, onClose }: { ios: boolean; onClose: () => void }) {
  const list = ios ? copy.install.ios : copy.install.other;
  return (
    <div
      role="region"
      aria-label={ios ? copy.install.iosTitle : copy.install.otherTitle}
      className="animate-rise rounded-card bg-surface p-4 text-left text-text shadow-float"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="font-bold">{ios ? copy.install.iosTitle : copy.install.otherTitle}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.install.close}
          className="-mr-2 flex size-tap items-center justify-center rounded-pill text-text-muted hover:bg-surface-low"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <ol className="space-y-2">
        {list.map(({ k, t }, i) => {
          const Icon = ICONS[k]!;
          return (
            <li key={k} className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-ok-bg font-label text-sm font-bold text-primary">
                {i + 1}
              </span>
              <span className="flex-1">{t}</span>
              <Icon aria-hidden className="size-5 shrink-0 text-text-muted" />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Account page row (M0-W): what installing gives you and the button; gone inside the installed app. */
export function InstallRow() {
  const m = useSyncExternalStore(subscribe, mode, () => 'server' as const);
  if (m === 'app') return null;
  return (
    <section className="space-y-3 rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-ok-bg text-primary">
          <Download aria-hidden className="size-5" />
        </span>
        <div>
          <p className="font-semibold">{copy.install.row}</p>
          <p className="text-sm text-text-muted">{copy.install.rowHint}</p>
        </div>
      </div>
      <InstallButton className="[&>button]:w-full" />
      <Link href="/" className="inline-flex min-h-tap items-center text-sm font-semibold text-primary">
        {copy.install.about(settings.appName)}
      </Link>
    </section>
  );
}
