import { describe, expect, it } from 'vitest';
import { mayRun, type Caller } from '../src/authorize';
import type { Command } from '../src/commands';
import { at, booking, shopState } from './fixtures';

const mine = { ...booking({ barberId: 'raju', start: '16:20', min: 25 }), id: 'b1', customerId: 'asha' };
const vikashs = { ...booking({ barberId: 'vikash', start: '16:20', min: 25 }), id: 'b2', customerId: 'ravi' };
const s = shopState({ bookings: [mine, vikashs] });
const customer: Caller = { userId: 'asha', staff: null };
const raju: Caller = { userId: 'u-raju', staff: { role: 'barber', barberId: 'raju' } };
const owner: Caller = { userId: 'u-owner', staff: { role: 'owner', barberId: null } };
const ok = (c: Caller, cmd: Command) => mayRun(c, cmd, s);

describe('mayRun (M0-F, T18)', () => {
  it('a customer books only for themself and acts only on their own booking', () => {
    const book: Command = {
      type: 'book',
      serviceIds: ['haircut'],
      slotStart: at('17:00'),
      customerId: 'asha',
      customerName: '',
      travelMin: null,
    };
    expect(ok(customer, book)).toBe(true);
    expect(ok(customer, { ...book, customerId: 'ravi' })).toBe(false);
    expect(ok(customer, { type: 'check_in', bookingId: 'b1' })).toBe(true);
    expect(ok(customer, { type: 'on_my_way', bookingId: 'b1' })).toBe(true);
    expect(ok(customer, { type: 'on_my_way', bookingId: 'b2' })).toBe(false);
    expect(ok(customer, { type: 'cancel', bookingId: 'b2' })).toBe(false);
    expect(ok(customer, { type: 'cancel', bookingId: 'nope' })).toBe(false);
  });

  it('a customer may accept a Shift but not reassign or run counter commands', () => {
    expect(
      ok(customer, {
        type: 'move',
        bookingId: 'b1',
        barberId: 'vikash',
        slotStart: at('16:40'),
        reason: 'shift',
      }),
    ).toBe(true);
    expect(ok(customer, { type: 'move', bookingId: 'b1', barberId: 'vikash', reason: 'reassign' })).toBe(
      false,
    );
    expect(ok(customer, { type: 'mark_arrived', bookingId: 'b1' })).toBe(false);
    expect(ok(customer, { type: 'complete', bookingId: 'b1', method: 'cash' })).toBe(false);
  });

  it('a customer adds a service only in fit mode, only to their own booking', () => {
    const add = { type: 'add_service', bookingId: 'b1', serviceId: 'beard' } as const;
    expect(ok(customer, { ...add, fit: true })).toBe(true);
    expect(ok(customer, add)).toBe(false); // the counter's shove-the-others mode is staff only
    expect(ok(customer, { ...add, bookingId: 'b2', fit: true })).toBe(false);
    expect(ok(raju, add)).toBe(true);
  });

  it('a barber acts in their own lane only; walk-ins only into their lane', () => {
    expect(ok(raju, { type: 'mark_arrived', bookingId: 'b1' })).toBe(true);
    expect(ok(raju, { type: 'mark_arrived', bookingId: 'b2' })).toBe(false);
    expect(ok(raju, { type: 'start', bookingId: 'b2', barberId: 'raju' })).toBe(true);
    expect(ok(raju, { type: 'walk_in', serviceIds: ['haircut'], barberId: 'raju' })).toBe(true);
    expect(ok(raju, { type: 'walk_in', serviceIds: ['haircut'] })).toBe(false);
    expect(ok(raju, { type: 'set_status', barberId: 'vikash', status: 'break' })).toBe(false);
    expect(ok(raju, { type: 'move', bookingId: 'b2', barberId: 'raju', reason: 'reassign' })).toBe(false);
  });

  it('owners act anywhere; nobody runs watchdog or raw undo from the browser', () => {
    expect(ok(owner, { type: 'move', bookingId: 'b2', barberId: 'raju', reason: 'reassign' })).toBe(true);
    expect(ok(owner, { type: 'walk_in', serviceIds: ['haircut'] })).toBe(true);
    expect(ok(owner, { type: 'watchdog', bookingId: 'b1' })).toBe(false);
    expect(ok(owner, { type: 'undo', changes: [], at: 0 })).toBe(false);
    expect(ok(owner, { type: 'check_in', bookingId: 'b1' })).toBe(false);
  });
});
