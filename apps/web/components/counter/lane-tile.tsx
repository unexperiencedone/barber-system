import type { BarberLane, LaneView } from '@barber/core';
import { Card, cn } from '@barber/ui';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Coffee,
  Moon,
  Scissors,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { CommandButton } from '@/components/counter/counter-actions';
import { copy } from '@/lib/copy';
import { clock, rupees } from '@/lib/format';

type Status = LaneView['status'];
/** The Counter's lane, or a barber's own (no amounts at all, M0-F). */
type Lane = LaneView | BarberLane;

/** One look per state, so a glance from across the shop reads it: a coloured band, an icon and a word. */
const LOOK: Record<Status, { label: string; icon: LucideIcon; band: string; pill: string }> = {
  in_chair: { label: copy.lane.inChair, icon: Scissors, band: 'bg-warn', pill: 'bg-warn-bg text-warn' },
  free: { label: copy.lane.free, icon: CheckCircle2, band: 'bg-ok', pill: 'bg-ok-bg text-ok' },
  break: {
    label: copy.lane.break,
    icon: Coffee,
    band: 'bg-neutral-badge',
    pill: 'bg-neutral-badge-bg text-neutral-badge',
  },
  off: { label: copy.lane.off, icon: Moon, band: 'bg-border', pill: 'bg-surface-low text-text-muted' },
};

const who = (name: string) => name || copy.lane.customer;

/**
 * Counter X: one card per barber, in chair order (M0-V). Top to bottom: who and their state; who's in the chair
 * with time left as a bar; anyone still to pay; who's next. `canAct` = this person may work this lane;
 * `showMoney` = this role may see amounts (barbers never do, M0-F). Every button is one core command.
 */
export function LaneTile({
  lane,
  timeZone,
  canAct,
  showMoney,
  className,
  style,
}: {
  lane: Lane;
  timeZone: string;
  canAct: boolean;
  showMoney: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const s = lane.session;
  const amount = (x: object) =>
    showMoney && 'totalPaise' in x && typeof x.totalPaise === 'number' ? ` · ${rupees(x.totalPaise)}` : '';
  const look = LOOK[lane.status];
  const Icon = look.icon;
  return (
    <Card className={cn('relative flex flex-col gap-4 overflow-hidden pt-5', className)} style={style}>
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1.5 transition-colors', look.band)} />

      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface-high text-lg font-bold"
        >
          {lane.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-tight font-bold">{lane.name}</h2>
          {lane.chairNo !== null && (
            <p className="text-sm text-text-muted">{copy.lane.chair(lane.chairNo)}</p>
          )}
        </div>
        <span
          key={lane.status} // a new state pops in, so a change across the room is noticed
          className={cn(
            'inline-flex animate-pop items-center gap-1.5 rounded-pill px-3 py-1.5 font-label text-sm font-bold',
            look.pill,
          )}
        >
          <Icon aria-hidden className="size-4" />
          {look.label}
        </span>
      </header>

      {s ? (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-label text-xs font-bold tracking-wide text-text-muted uppercase">
                {copy.lane.now}
              </p>
              <p className="truncate text-xl font-bold">{who(s.customerName)}</p>
              <p className="text-sm text-text-muted">
                {s.services.join(' + ')}
                {amount(s)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-3xl leading-none font-extrabold tabular-nums">
                {copy.lane.minLeft(s.minutesLeft)}
              </p>
              <p className="mt-1 text-sm text-text-muted tabular-nums">
                {copy.lane.doneBy(clock(s.endsAt, timeZone))}
              </p>
            </div>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(s.progress * 100)}
            aria-label={copy.lane.minLeft(s.minutesLeft)}
            className="h-2.5 overflow-hidden rounded-pill bg-surface-high"
          >
            <div
              className="h-full origin-left animate-[sweep_0.9s_var(--ease-glide)_both] rounded-pill bg-warn transition-[width] duration-1000 ease-out"
              style={{ width: `${Math.max(4, s.progress * 100)}%` }}
            />
          </div>

          {s.needsAnswer && (
            <div className="animate-rise space-y-2 rounded-card bg-late-bg p-3 text-late" role="alert">
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle aria-hidden className="size-5 shrink-0" />
                {copy.lane.ask(who(s.customerName), lane.name)}
              </p>
              {canAct && (
                <div className="grid grid-cols-2 gap-2">
                  <CommandButton
                    cmd={{ type: 'ack_overrun', bookingId: s.bookingId }}
                    label={copy.lane.stillCutting}
                    done="Kept in the chair"
                  />
                  <CommandButton
                    cmd={{ type: 'free_chair', bookingId: s.bookingId }}
                    label={copy.lane.finished}
                    done="Chair free, payment pending"
                  />
                </div>
              )}
            </div>
          )}
          {canAct && <PaidButtons bookingId={s.bookingId} />}
        </section>
      ) : (
        <IdleLine lane={lane} />
      )}

      {lane.billingPending.length > 0 && (
        <section className="space-y-2 rounded-card bg-warn-bg p-3 text-warn">
          <p className="font-label text-xs font-bold tracking-wide uppercase">{copy.lane.toPay}</p>
          {lane.billingPending.map((b) => (
            <div key={b.bookingId} className="space-y-2">
              <p className="font-semibold">
                {who(b.customerName)}
                {amount(b)}
              </p>
              {canAct && <PaidButtons bookingId={b.bookingId} />}
            </div>
          ))}
        </section>
      )}

      {lane.status !== 'off' && (
        <footer className="mt-auto flex min-h-tap items-center justify-between gap-3 border-t pt-3">
          {lane.next ? (
            <>
              <p className="min-w-0">
                <span className="font-label text-xs font-bold tracking-wide text-text-muted uppercase">
                  {copy.lane.next}
                </span>
                <span className="block truncate">
                  <strong>{who(lane.next.customerName)}</strong> ·{' '}
                  <span className="tabular-nums">{clock(lane.next.start, timeZone)}</span>
                  {lane.next.arrived && (
                    <span className="ml-2 rounded-pill bg-ok-bg px-2 py-0.5 text-sm font-semibold text-ok">
                      {copy.lane.hereNow}
                    </span>
                  )}
                </span>
              </p>
              {canAct &&
                lane.status === 'free' &&
                (lane.next.arrived ? (
                  <CommandButton
                    variant="action"
                    cmd={{ type: 'start', bookingId: lane.next.bookingId, barberId: lane.barberId }}
                    label={copy.lane.startNext}
                    done={`Started ${who(lane.next.customerName)}`}
                  />
                ) : (
                  <CommandButton
                    cmd={{ type: 'mark_arrived', bookingId: lane.next.bookingId, override: true }}
                    label={copy.lane.markHere}
                    done="Marked as here"
                  />
                ))}
            </>
          ) : (
            <p className="text-text-muted">{copy.lane.noOne}</p>
          )}
        </footer>
      )}
    </Card>
  );
}

/** No one in the chair: one big line that says what the state means. */
function IdleLine({ lane }: { lane: Lane }) {
  const look = LOOK[lane.status];
  const Icon = look.icon;
  const [title, hint] =
    lane.status === 'free'
      ? [copy.lane.freeNow, copy.lane.freeHint]
      : lane.status === 'break'
        ? [copy.lane.break, copy.lane.breakHint(lane.backInMin)]
        : [copy.lane.off, copy.lane.offHint];
  return (
    <div className="flex items-center gap-3">
      <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-pill', look.pill)}>
        <Icon aria-hidden className="size-6" />
      </span>
      <div>
        <p className="text-xl font-bold">{title}</p>
        <p className="text-text-muted">{hint}</p>
      </div>
    </div>
  );
}

/** Paid & Done (M0-I: staff confirm UPI themselves). */
function PaidButtons({ bookingId }: { bookingId: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <CommandButton
        variant="action"
        cmd={{ type: 'complete', bookingId, method: 'upi' }}
        label={
          <>
            <Smartphone aria-hidden className="size-5" />
            {copy.lane.paidUpi}
          </>
        }
        done="Paid by UPI"
      />
      <CommandButton
        variant="action"
        cmd={{ type: 'complete', bookingId, method: 'cash' }}
        label={
          <>
            <Banknote aria-hidden className="size-5" />
            {copy.lane.paidCash}
          </>
        }
        done="Paid in cash"
      />
    </div>
  );
}
