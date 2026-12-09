import { can, counterView } from '@barber/core';
import { Card, SectionLabel, cn } from '@barber/ui';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  MonitorCheck,
  Scissors,
  Settings,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentActor } from '@/lib/access';
import { copy } from '@/lib/copy';
import { staffDay } from '@/lib/data';
import { serverNow } from '@/lib/now';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Dashboard' };

/** Owner / manager dashboard: today in four numbers, every chair right now, and the way into each screen (M0-V). */
export default async function ShopDashboard({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  const actor = (await currentActor(shopId))!;
  if (actor.role === 'barber') redirect(`/shop/${shopId}/me`);
  const now = serverNow();
  const day = await staffDay(await supabaseServer(), shopId, now);
  if (!day) redirect('/staff');
  const view = counterView(day.state, now);
  const t = copy.staff;
  const stats: { key: keyof typeof t.stats; n: number; icon: LucideIcon; tone: string }[] = [
    {
      key: 'inChair',
      n: view.lanes.filter((l) => l.status === 'in_chair').length,
      icon: Scissors,
      tone: 'bg-warn-bg text-warn',
    },
    { key: 'waiting', n: view.upcoming.length, icon: Clock, tone: 'bg-surface-high text-text' },
    {
      key: 'done',
      n: day.state.bookings.filter((b) => b.status === 'completed').length,
      icon: CheckCircle2,
      tone: 'bg-ok-bg text-ok',
    },
    {
      key: 'onDuty',
      n: view.lanes.filter((l) => l.status === 'in_chair' || l.status === 'free').length,
      icon: Users,
      tone: 'bg-surface-high text-text',
    },
  ];
  const base = `/shop/${shopId}`;
  const links: {
    href: string;
    label: string;
    hint: string;
    icon: LucideIcon;
    show: boolean;
    main?: boolean;
  }[] = [
    {
      href: `${base}/counter`,
      label: 'Counter',
      hint: t.links.counter,
      icon: MonitorCheck,
      show: true,
      main: true,
    },
    { href: `${base}/day`, label: 'Duty', hint: t.links.duty, icon: CalendarClock, show: true },
    {
      href: `${base}/cashbook`,
      label: 'Cashbook',
      hint: t.links.cashbook,
      icon: Wallet,
      show: can(actor, 'cashbook.view'),
    },
    {
      href: `${base}/settings`,
      label: 'Settings',
      hint: t.links.settings,
      icon: Settings,
      show: can(actor, 'shop.settings'),
    },
  ];
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 lg:p-6">
      <header>
        <p className="font-label text-sm font-bold tracking-wide text-text-muted uppercase">{t.today}</p>
        <h1 className="text-2xl font-bold">{day.info.name}</h1>
      </header>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(({ key, n, icon: Icon, tone }, i) => (
          <Card key={key} className="animate-rise space-y-3" style={{ animationDelay: `${i * 50}ms` }}>
            <span className={cn('flex size-10 items-center justify-center rounded-pill', tone)}>
              <Icon aria-hidden className="size-5" />
            </span>
            <div>
              <dd className="text-4xl leading-none font-extrabold tabular-nums">{n}</dd>
              <dt className="mt-1.5 font-semibold">{t.stats[key].label}</dt>
              <p className="text-sm text-text-muted">{t.stats[key].hint}</p>
            </div>
          </Card>
        ))}
      </dl>

      {view.checkins.length > 0 && (
        <Link
          href={`${base}/counter`}
          className="flex animate-rise items-center gap-3 rounded-card bg-warn-bg p-4 font-semibold text-warn"
        >
          <UserCheck aria-hidden className="size-6 shrink-0" />
          <span className="flex-1">{t.checkinsWaiting(view.checkins.length)}</span>
          <ChevronRight aria-hidden className="size-5" />
        </Link>
      )}

      <section className="space-y-2">
        <SectionLabel>{copy.lane.now}</SectionLabel>
        <ul className="grid gap-2 md:grid-cols-2">
          {view.lanes.map((l) => (
            <li
              key={l.barberId}
              className="flex min-h-tap-counter items-center gap-3 rounded-card border bg-surface px-4 py-2"
            >
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-high font-bold"
              >
                {l.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate">{l.name}</strong>
                <span className="block truncate text-sm text-text-muted">
                  {l.session
                    ? `${l.session.customerName || copy.lane.customer} · ${copy.lane.minLeft(l.session.minutesLeft)}`
                    : l.status === 'break'
                      ? copy.lane.breakHint(l.backInMin)
                      : l.status === 'free'
                        ? copy.lane.freeHint
                        : copy.lane.offHint}
                </span>
              </span>
              <span className={cn('shrink-0 rounded-pill px-2.5 py-1 text-sm font-semibold', PILL[l.status])}>
                {copy.lane[l.status === 'in_chair' ? 'inChair' : l.status]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <SectionLabel>{t.open}</SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          {links
            .filter((l) => l.show)
            .map(({ href, label, hint, icon: Icon, main }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  'group flex min-h-tap-counter items-center gap-4 rounded-card border p-4 transition-[transform,background-color] active:scale-[0.98]',
                  main ? 'border-transparent bg-primary text-on-primary' : 'bg-surface hover:bg-surface-low',
                )}
              >
                <span
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-pill',
                    main ? 'bg-on-primary/15' : 'bg-surface-high',
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-lg">{label}</strong>
                  <span className={cn('block text-sm', main ? 'opacity-80' : 'text-text-muted')}>{hint}</span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-5 transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            ))}
        </div>
      </section>
    </main>
  );
}

const PILL: Record<'in_chair' | 'free' | 'break' | 'off', string> = {
  in_chair: 'bg-warn-bg text-warn',
  free: 'bg-ok-bg text-ok',
  break: 'bg-neutral-badge-bg text-neutral-badge',
  off: 'bg-surface-low text-text-muted',
};
