import { describe, expect, it } from 'vitest';
import { toDbChange, toRow } from '../src/write';

describe('toRow / toDbChange', () => {
  it('maps camelCase to columns and instants to ISO, keeping nulls', () => {
    expect(toRow({ slotStart: 0, customerName: 'Asha', arrivedAt: null, lateMoves: 1 })).toEqual({
      slot_start: '1970-01-01T00:00:00.000Z',
      customer_name: 'Asha',
      arrived_at: null,
      late_moves: 1,
    });
  });

  it('nests booking items and keeps before/after for optimistic updates', () => {
    expect(
      toDbChange({
        table: 'bookings',
        op: 'update',
        id: 'b1',
        before: { status: 'confirmed', items: [] },
        after: {
          status: 'arrived',
          items: [{ serviceId: 's', pricePaise: 100, plannedMin: 20, addedMidChair: true }],
        },
      }),
    ).toEqual({
      table: 'bookings',
      op: 'update',
      id: 'b1',
      before: { status: 'confirmed', items: [] },
      after: {
        status: 'arrived',
        items: [{ service_id: 's', price_paise: 100, planned_min: 20, added_mid_chair: true }],
      },
    });
  });
});
