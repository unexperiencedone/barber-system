import type { LaneView } from '@barber/core';
import { Card, StatusBadge, type StatusTone } from '@barber/ui';
import { CommandButton } from '@/components/counter/counter-actions';
import { copy } from '@/lib/copy';
import { clock, rupees } from '@/lib/format';

const TONE: Record<LaneView['status'], StatusTone> = {
  in_chair: 'warn',
  free: 'ok',
  break: 'neutral',
  off: 'neutral',
};
const LABEL: Record<LaneView['status'], string> = {
  in_chair: copy.lane.inChair,
  free: copy.lane.free,
  break: copy.lane.break,
  off: copy.lane.off,
};

/**
 * Counter X: one tile per barber, in chair order. `canAct` = this person may work this lane;
 * `showMoney` = this role may see amounts (barbers never do, M0-F). Every button is one core command.
 */
export function LaneTile({
  lane,
  timeZone,
  canAct,
  showMoney,
}: {
  lane: LaneView;
  timeZone: string;
  canAct: boolean;
  showMoney: boolean;
}) {
  const s = lane.session;
  const amount = (paise: number) => (showMoney ? ` · ${rupees(paise)}` : '');
  return (
    <Card className="flex flex-col gap-3">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-bold">
          {lane.chairNo !== null && <span className="text-text-muted">Chair {lane.chairNo} · </span>}
          {lane.name}
        </h2>
        <StatusBadge tone={TONE[lane.status]}>
          {LABEL[lane.status]}
          {lane.backInMin !== null && ` · ${copy.lane.backIn(lane.backInMin)}`}
        </StatusBadge>
      </header>

      {s && (
        <div className="space-y-1">
          <p className="font-semibold">{s.customerName || 'Customer'}</p>
          <p className="text-sm text-text-muted">
            {s.services.join(' + ')}
            {amount(s.totalPaise)}
          </p>
          <p className="text-3xl font-extrabold tabular-nums">{copy.lane.minLeft(s.minutesLeft)}</p>
          {s.needsAnswer && (
            <div className="rounded-md bg-late-bg p-2 text-late" role="alert">
              <p className="font-semibold">
                Is {s.customerName || 'the customer'} still in {lane.name}&apos;s chair?
              </p>
              {canAct && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <CommandButton
                    cmd={{ type: 'ack_overrun', bookingId: s.bookingId }}
                    label="Still cutting"
                    done="Kept in the chair"
                  />
                  <CommandButton
                    cmd={{ type: 'free_chair', bookingId: s.bookingId }}
                    label="Done"
                    done="Chair free, payment pending"
                  />
                </div>
              )}
            </div>
          )}
          {canAct && <PaidButtons bookingId={s.bookingId} />}
        </div>
      )}

      {lane.billingPending.map((b) => (
        <div
          key={b.bookingId}
          className="flex items-center justify-between rounded-md bg-warn-bg p-2 text-warn"
        >
          <span className="font-semibold">
            {b.customerName || 'Customer'}
            {amount(b.totalPaise)}
          </span>
          {canAct && <PaidButtons bookingId={b.bookingId} />}
        </div>
      ))}

      {lane.next ? (
        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-2">
          <span className="text-sm">
            Next: <strong>{lane.next.customerName || 'Customer'}</strong> ·{' '}
            <span className="tabular-nums">{clock(lane.next.start, timeZone)}</span>
            {lane.next.arrived && ' · here'}
          </span>
          {canAct &&
            lane.status === 'free' &&
            (lane.next.arrived ? (
              <CommandButton
                variant="action"
                cmd={{ type: 'start', bookingId: lane.next.bookingId, barberId: lane.barberId }}
                label="Start next"
                done={`Started ${lane.next.customerName || 'customer'}`}
              />
            ) : (
              <CommandButton
                cmd={{ type: 'mark_arrived', bookingId: lane.next.bookingId, override: true }}
                label="Here"
                done="Marked as here"
              />
            ))}
        </div>
      ) : (
        lane.status === 'free' && <p className="mt-auto text-sm text-text-muted">No one waiting</p>
      )}
    </Card>
  );
}

/** Paid & Done (M0-I: staff confirm UPI themselves). */
function PaidButtons({ bookingId }: { bookingId: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <CommandButton
        variant="action"
        cmd={{ type: 'complete', bookingId, method: 'upi' }}
        label="Paid UPI"
        done="Paid by UPI"
      />
      <CommandButton
        variant="action"
        cmd={{ type: 'complete', bookingId, method: 'cash' }}
        label="Paid cash"
        done="Paid in cash"
      />
    </div>
  );
}
