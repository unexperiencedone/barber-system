/**
 * Who may run which command (decision M0-F + T18). The server asks this before `execute`; the browser never
 * writes rows itself. Staff go through the privilege list (`can`), customers may act only on their own booking.
 * `watchdog` belongs to the worker and `undo` is checked by the server's signed undo token, so neither is here.
 */
import { can, type Actor, type Privilege } from './access';
import type { Command } from './commands';
import type { ShopState } from './types';

export interface Caller {
  userId: string;
  /** The caller's staff role in this shop, or null for a customer. */
  staff: Actor | null;
}

type Need = { privilege: Privilege; lane: string | null } | 'customer' | 'never';

const CUSTOMER_COMMANDS: ReadonlySet<Command['type']> = new Set([
  'book',
  'check_in',
  'on_my_way',
  'cancel',
  'move',
  'add_service',
]);

function staffNeed(cmd: Command, state: ShopState): Need {
  const lane = (bookingId: string) => state.bookings.find((b) => b.id === bookingId)?.barberId ?? null;
  switch (cmd.type) {
    case 'set_status':
      return { privilege: 'duty.edit', lane: cmd.barberId };
    case 'mark_arrived':
    case 'reject_check_in':
      return { privilege: 'checkin.approve', lane: lane(cmd.bookingId) };
    case 'start':
      return { privilege: 'lane.act', lane: cmd.barberId ?? lane(cmd.bookingId) };
    case 'add_service':
    case 'free_chair':
    case 'complete':
    case 'ack_overrun':
    case 'cancel':
    case 'mark_no_show':
      return { privilege: 'lane.act', lane: lane(cmd.bookingId) };
    case 'move': // a reassign touches two lanes: the barber must own both
      return lane(cmd.bookingId) === cmd.barberId || cmd.reason !== 'reassign'
        ? { privilege: 'lane.act', lane: cmd.barberId }
        : { privilege: 'lane.act', lane: null };
    case 'walk_in':
      return { privilege: 'walk_in', lane: cmd.barberId ?? null };
    default:
      return 'never';
  }
}

export function mayRun(caller: Caller, cmd: Command, state: ShopState): boolean {
  if (cmd.type === 'watchdog' || cmd.type === 'undo') return false;
  if (caller.staff && caller.staff.role !== 'customer') {
    const need = staffNeed(cmd, state);
    if (need === 'never' || need === 'customer') return false;
    // a lane-less act (walk-in for "any barber", a cross-lane reassign) needs shop-wide scope
    return need.lane === null
      ? can(caller.staff, need.privilege, { barberId: '\0any-lane' })
      : can(caller.staff, need.privilege, { barberId: need.lane });
  }
  if (!CUSTOMER_COMMANDS.has(cmd.type)) return false;
  if (cmd.type === 'book') return cmd.customerId === caller.userId;
  const b = state.bookings.find((x) => 'bookingId' in cmd && x.id === cmd.bookingId);
  if (!b || b.customerId !== caller.userId) return false;
  // a customer adds services only in fit mode (no shoving others), and only accepts the Shift offer (M0-A)
  if (cmd.type === 'add_service') return cmd.fit === true;
  return cmd.type !== 'move' || (cmd.reason === 'shift' && cmd.slotStart !== undefined);
}
