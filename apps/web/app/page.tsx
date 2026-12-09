import { cn } from '@barber/ui';
import {
  ArrowRight,
  CalendarCheck,
  MonitorCheck,
  Navigation,
  RefreshCw,
  Scissors,
  Search,
  Smartphone,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { InstallButton } from '@/components/install-button';
import { HeroScene } from '@/components/landing/hero-scene';
import { Reveal } from '@/components/landing/reveal';
import { BookArt, CounterArt, FindArt, GoArt } from '@/components/landing/step-art';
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
 * The front page `/` (M0-W, M0-Y, M0-Z): what SalonChalo does and the way to install it. Laid out like Flighty's and
 * Citymapper's sites: one promise beside a small living map of the product, then each step with a moving picture of
 * that part of the app, the live journey line, why, install, and the Counter Board for salons. Sections rise in as
 * they scroll into view. White page, green accent ([[white-background]]); made-up salons and times.
 */
export default function Landing() {
  // the demo booking always reads as an ordinary evening (5:20 PM in India, today), whatever the hour:
  // leave at 5:28, a 6 min ride, in the chair at 5:37
  const now = istDay(serverNow()) + (17 * 60 + 20) * MIN;
  const at = (m: number) => now + m * MIN;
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
        {/* Hero: the promise on the left, the product as a living map on the right */}
        <section className="relative isolate overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)] bg-[size:22px_22px]"
          />
          <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-16 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14 lg:px-6 lg:pt-20 lg:pb-24">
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
                  className="inline-flex min-h-tap-counter items-center gap-2 rounded-md border border-border bg-surface px-5 text-lg font-semibold hover:bg-surface-low"
                >
                  {t.openWeb}
                </Link>
              </div>
              <p className="animate-rise text-sm text-text-muted" style={delay(4)}>
                {copy.install.free}
              </p>
            </div>
            <div className="animate-rise" style={delay(2)} aria-hidden>
              <HeroScene seat={clock(at(17), TZ)} leave={clock(at(8), TZ)} />
            </div>
          </div>
        </section>

        {/* How it works: each step with a small moving picture of that part of the app */}
        <Band title={t.stepsTitle}>
          <ol className="grid gap-4 md:grid-cols-3">
            {t.steps.map((s, i) => (
              <Reveal
                as="li"
                key={s.h}
                delay={i * 120}
                className="flex h-full flex-col rounded-hero bg-surface p-6 shadow-card"
              >
                <div
                  className="mb-6 flex min-h-36 flex-col justify-center rounded-card bg-surface-low p-4"
                  aria-hidden
                >
                  {i === 0 && <FindArt />}
                  {i === 1 && <BookArt slots={[20, 35, 50, 65, 80, 95].map((m) => clock(at(m), TZ))} />}
                  {i === 2 && <GoArt leave={clock(at(12), TZ)} />}
                </div>
                <span className="flex items-center gap-3">
                  <Badge icon={[Search, CalendarCheck, Navigation][i]!} />
                  <span className="font-label text-sm font-bold text-text-muted">0{i + 1}</span>
                </span>
                <h3 className="mt-4 text-xl font-bold">{s.h}</h3>
                <p className="mt-1.5 leading-relaxed text-text-muted">{s.p}</p>
              </Reveal>
            ))}
          </ol>
        </Band>

        {/* The journey line, as the booking screen shows it */}
        <section className="py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-14 lg:px-6">
            <Reveal>
              <h2 className="text-3xl font-extrabold tracking-tight text-balance lg:text-4xl">
                {t.liveTitle}
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-text-muted">{t.liveLead}</p>
            </Reveal>
            <Reveal delay={150}>
              <div className="rounded-hero bg-surface p-5 shadow-float sm:p-6" aria-hidden>
                <p className="mb-4 flex items-center gap-2 font-label text-xs font-bold tracking-wide text-text-muted uppercase">
                  <span className="size-2 animate-breathe rounded-pill bg-primary" />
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
            </Reveal>
          </div>
        </section>

        <Band title={t.whyTitle} tint>
          <ul className="grid gap-6 md:grid-cols-3">
            {t.why.map((w, i) => (
              <Reveal as="li" key={w.h} delay={i * 120} className="flex gap-4">
                <Badge icon={[RefreshCw, Timer, Smartphone][i]!} />
                <div>
                  <h3 className="text-lg font-bold">{w.h}</h3>
                  <p className="mt-1 leading-relaxed text-text-muted">{w.p}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </Band>

        <Reveal>
          <section id="install" className="mx-auto max-w-3xl px-4 py-16 text-center lg:py-24">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance lg:text-4xl">
              {t.installTitle}
            </h2>
            <p className="mt-3 text-lg text-text-muted">{t.installLead}</p>
            <InstallButton className="mx-auto mt-8 flex max-w-sm flex-col items-center" />
          </section>
        </Reveal>

        <section className="mx-auto max-w-6xl px-4 pb-16 lg:px-6 lg:pb-24">
          <Reveal className="grid gap-8 rounded-hero bg-surface p-6 shadow-card md:grid-cols-[1fr_minmax(0,22rem)] md:items-center lg:p-10">
            <div>
              <Badge icon={MonitorCheck} big />
              <div className="mt-5">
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
                className="mt-6 inline-flex min-h-tap-counter items-center justify-center gap-2 rounded-md bg-primary px-5 text-lg font-semibold text-on-primary hover:bg-primary/90"
              >
                {t.shopsCta}
                <ArrowRight aria-hidden className="size-5" />
              </Link>
            </div>
            <div aria-hidden>
              <CounterArt />
            </div>
          </Reveal>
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

const IST = 330 * MIN;
const DAY = 1440 * MIN;
/** Midnight in India for the given instant. */
const istDay = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST;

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
