import { cn } from '@barber/ui';
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  MonitorCheck,
  Navigation,
  RefreshCw,
  Scissors,
  Search,
  Smartphone,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { InstallButton } from '@/components/install-button';
import { JourneyLine, type Stop } from '@/components/journey-line';
import { LegalLinks } from '@/components/legal-page';
import { copy } from '@/lib/copy';
import { clock } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { settings } from '@/lib/settings';
import { JsonLd, OG, siteLd, tagline } from '@/lib/seo';
import { HOME } from '@/lib/routes';
import type { Metadata } from 'next';

const t = copy.landing;
const MIN = 60_000;
const TZ = 'Asia/Kolkata';

/** The front page (M0-Y): Google takes the site's name from here (WebSite JSON-LD below, M0-X). */
export const metadata: Metadata = {
  title: { absolute: `${settings.appName} · ${tagline}` },
  description: t.lead,
  alternates: { canonical: '/' },
  openGraph: { ...OG, url: '/' },
};

/**
 * The front page `/` (M0-W, M0-Y): what SalonChalo does and the way to install it. Laid out like Flighty's and Citymapper's sites:
 * one promise, the product itself as the picture (the real journey line, made-up times), then how, why, install,
 * and a line for salons. White page, green accent ([[white-background]]).
 */
export default function Landing() {
  const now = serverNow();
  const at = (m: number) => now + m * MIN; // the demo booking: leave in 8 min, 6 min ride, seated at +17
  const stops: Stop[] = [
    { key: 'leave', label: copy.journey.leave, at: at(8), time: clock(at(8), TZ) },
    { key: 'arrive', label: copy.journey.arrive, at: at(14), time: clock(at(14), TZ) },
    {
      key: 'chair',
      label: copy.journey.chair,
      at: at(17),
      time: clock(at(17), TZ),
      note: copy.journey.with('Raju'),
    },
    { key: 'done', label: copy.journey.done, at: at(52), time: clock(at(52), TZ) },
  ];
  return (
    <div className="min-h-dvh bg-bg">
      <JsonLd data={siteLd} />
      <header className="bar-blur sticky top-0 z-30 border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 lg:px-6">
          <Wordmark />
          <Link
            href={HOME}
            className="inline-flex min-h-tap items-center gap-1.5 rounded-pill px-4 font-semibold whitespace-nowrap text-primary hover:bg-ok-bg"
          >
            <span className="sm:hidden">{copy.install.openShort}</span>
            <span className="hidden sm:inline">{copy.install.open(settings.appName)}</span>
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </header>

      <main>
        {/* Hero: the promise on the left, the product on the right */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:px-6 lg:pt-20 lg:pb-24">
          <div className="space-y-6">
            <h1
              className="animate-rise text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl"
              style={delay(1)}
            >
              {t.h1}
            </h1>
            <p className="max-w-xl animate-rise text-lg leading-relaxed text-text-muted" style={delay(2)}>
              {t.lead}
            </p>
            <div className="flex animate-rise flex-wrap items-start gap-3" style={delay(3)}>
              <InstallButton />
              <Link
                href={HOME}
                className="inline-flex min-h-tap-counter items-center gap-2 rounded-md border border-border px-5 text-lg font-semibold hover:bg-surface"
              >
                {t.openWeb}
              </Link>
            </div>
            <p className="animate-rise text-sm text-text-muted" style={delay(4)}>
              {copy.install.free}
            </p>
          </div>

          <div className="relative animate-rise space-y-4" style={delay(2)} aria-hidden>
            <span className="absolute -inset-6 -z-10 rounded-[3rem] bg-mint opacity-25 blur-3xl" />
            <DemoCard now={now} />
            <div className="rounded-hero bg-surface p-5 shadow-float">
              <p className="mb-4 flex items-center gap-2 font-label text-xs font-bold tracking-wide text-text-muted uppercase">
                <span className="size-2 rounded-pill bg-primary" />
                {copy.journey.label}
              </p>
              <div className="hidden sm:block">
                <JourneyLine stops={stops} status="confirmed" now={now} ride={6} />
              </div>
              <ol className="grid grid-cols-2 gap-x-4 gap-y-3 sm:hidden">
                {stops.map((s, i) => (
                  <li key={s.key} className="flex items-start gap-2">
                    <span
                      className={cn(
                        'mt-1 size-3 shrink-0 rounded-pill border-2',
                        i === 0 ? 'border-primary bg-live' : 'border-border bg-surface',
                      )}
                    />
                    <span>
                      <span className="block font-label text-xs font-bold text-text-muted uppercase">
                        {s.label}
                      </span>
                      <span className="block text-lg font-bold tabular-nums">{s.time}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <Band title={t.stepsTitle}>
          <ol className="grid gap-4 md:grid-cols-3">
            {t.steps.map((s, i) => (
              <li key={s.h} className="rounded-card bg-surface p-6 shadow-card">
                <span className="flex items-center gap-3">
                  <Badge icon={[Search, CalendarCheck, Navigation][i]!} />
                  <span className="font-label text-sm font-bold text-text-muted">0{i + 1}</span>
                </span>
                <h3 className="mt-4 text-xl font-bold">{s.h}</h3>
                <p className="mt-1.5 leading-relaxed text-text-muted">{s.p}</p>
              </li>
            ))}
          </ol>
        </Band>

        <Band title={t.whyTitle} tint>
          <ul className="grid gap-6 md:grid-cols-3">
            {t.why.map((w, i) => (
              <li key={w.h} className="flex gap-4">
                <Badge icon={[RefreshCw, Timer, Smartphone][i]!} />
                <div>
                  <h3 className="text-lg font-bold">{w.h}</h3>
                  <p className="mt-1 leading-relaxed text-text-muted">{w.p}</p>
                </div>
              </li>
            ))}
          </ul>
        </Band>

        <section id="install" className="mx-auto max-w-3xl px-4 py-16 text-center lg:py-24">
          <h2 className="text-3xl font-extrabold tracking-tight text-balance lg:text-4xl">
            {t.installTitle}
          </h2>
          <p className="mt-3 text-lg text-text-muted">{t.installLead}</p>
          <InstallButton className="mx-auto mt-8 flex max-w-sm flex-col items-center" />
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 lg:px-6 lg:pb-24">
          <div className="grid gap-6 rounded-hero bg-surface p-6 shadow-card md:grid-cols-[auto_1fr_auto] md:items-center lg:p-10">
            <Badge icon={MonitorCheck} big />
            <div>
              <h2 className="text-2xl font-extrabold">{t.shopsTitle}</h2>
              <p className="mt-2 max-w-2xl leading-relaxed text-text-muted">{t.shopsLead}</p>
              {settings.supportEmail && (
                <p className="mt-3 text-sm">
                  <a href={`mailto:${settings.supportEmail}`} className="font-semibold text-primary">
                    {t.shopsContact(settings.supportEmail)}
                  </a>
                </p>
              )}
            </div>
            <Link
              href="/login?next=%2Fstaff"
              className="inline-flex min-h-tap-counter items-center justify-center gap-2 rounded-md bg-primary px-5 text-lg font-semibold text-on-primary hover:bg-primary/90"
            >
              {t.shopsCta}
              <ArrowRight aria-hidden className="size-5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-8 sm:flex-row sm:justify-between lg:px-6">
          <Wordmark small />
          <LegalLinks />
          <p className="text-sm text-text-muted">
            © {new Date(now).getFullYear()} {settings.appName}
          </p>
        </div>
      </footer>
    </div>
  );
}

const delay = (n: number): CSSProperties => ({ animationDelay: `${n * 80}ms` });

function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <Link
      href="/"
      className={cn('flex items-center gap-2 font-extrabold tracking-tight', small ? 'text-lg' : 'text-xl')}
    >
      <span className="flex size-8 items-center justify-center rounded-pill bg-primary text-on-primary">
        <Scissors aria-hidden className="size-4" />
      </span>
      {settings.appName}
    </Link>
  );
}

function Badge({ icon: Icon, big = false }: { icon: LucideIcon; big?: boolean }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-pill bg-ok-bg text-primary',
        big ? 'size-14' : 'size-11',
      )}
    >
      <Icon aria-hidden className={big ? 'size-7' : 'size-5'} />
    </span>
  );
}

function Band({ title, tint = false, children }: { title: string; tint?: boolean; children: ReactNode }) {
  return (
    <section className={cn('py-16 lg:py-20', tint && 'bg-surface-low')}>
      <div className="mx-auto max-w-6xl px-4 lg:px-6">
        <h2 className="mb-8 text-3xl font-extrabold tracking-tight lg:text-4xl">{title}</h2>
        {children}
      </div>
    </section>
  );
}

/** A Fastest + nearest card as Home shows it, with made-up times. */
function DemoCard({ now }: { now: number }) {
  const d = t.demo;
  return (
    <div className="rounded-hero bg-surface p-5 shadow-float">
      <p className="font-label text-xs font-bold tracking-wide text-text-muted uppercase">{d.label}</p>
      <div className="mt-3 flex items-center gap-4">
        <Image
          src="/shops/royal-hair.jpg"
          alt=""
          width={72}
          height={72}
          className="size-16 shrink-0 rounded-card object-cover sm:size-18"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{d.shop}</p>
          <p className="text-sm text-text-muted">{d.meta}</p>
        </div>
        <p className="hidden shrink-0 items-center gap-1.5 rounded-pill bg-ok-bg px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-ok sm:inline-flex">
          <Clock aria-hidden className="size-3.5" />
          {d.wait}
        </p>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-4">
        <div>
          <p className="font-label text-xs font-bold text-text-muted uppercase">{d.seat}</p>
          <p className="text-2xl font-extrabold tabular-nums">{clock(now + 17 * MIN, TZ)}</p>
        </div>
        <div className="text-right">
          <p className="font-label text-xs font-bold text-text-muted uppercase">{d.leave}</p>
          <p className="text-2xl font-extrabold text-primary tabular-nums">{clock(now + 8 * MIN, TZ)}</p>
        </div>
      </div>
    </div>
  );
}
