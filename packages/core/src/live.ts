/**
 * Live updates adapter (decision D1). Screens and the worker ONLY talk to this interface, so the transport
 * (Supabase Realtime Broadcast today, SSE + Redis later) can be swapped without touching them.
 */
import type { Instant } from './time';

/** Every event that travels over a live channel. Payloads carry ids; clients refetch what they show. */
export type LiveEvent =
  | { type: 'booking.changed'; bookingId: string; at: Instant }
  | { type: 'lanes.changed'; shopId: string; at: Instant }
  | { type: 'checkin.requested'; bookingId: string; at: Instant }
  | { type: 'watchdog.chime'; bookingId: string; barberId: string; at: Instant }
  | { type: 'customer.on_way'; bookingId: string; customerName: string; etaMin: number | null; at: Instant }
  | { type: 'alert'; bookingId: string; kind: 'delay' | 'leave' | 'moved'; at: Instant };

export const channels = {
  /** Counter Board, map pins, Home "free near you". */
  shop: (shopId: string) => `shop:${shopId}`,
  /** One customer's tracker. */
  booking: (bookingId: string) => `booking:${bookingId}`,
};

export interface Live {
  publish(channel: string, event: LiveEvent): Promise<void>;
  /** Returns an unsubscribe function. */
  subscribe(channel: string, handler: (event: LiveEvent) => void): () => void;
}

/** In-process implementation for tests, local tools and the worker's dry runs. */
export function createMemoryLive(): Live {
  const subs = new Map<string, Set<(e: LiveEvent) => void>>();
  return {
    async publish(channel, event) {
      subs.get(channel)?.forEach((h) => h(event));
    },
    subscribe(channel, handler) {
      const set = subs.get(channel) ?? new Set();
      subs.set(channel, set.add(handler));
      return () => void set.delete(handler);
    },
  };
}
