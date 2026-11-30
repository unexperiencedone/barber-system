/**
 * Supabase Realtime Broadcast implementation of core's `Live` adapter (decision D1).
 * Publishing uses the HTTP endpoint (no socket needed, works from server actions and the worker).
 * Channels are public in Stage 1 and carry ids only; private channels with RLS come with Web Push in M2.
 */
import type { Live, LiveEvent } from '@barber/core';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

export function createSupabaseLive(client: SupabaseClient): Live {
  return {
    async publish(channel, event) {
      const ch = client.channel(channel);
      try {
        await ch.httpSend(event.type, event);
      } finally {
        await client.removeChannel(ch);
      }
    },
    subscribe(channel, handler) {
      const ch: RealtimeChannel = client
        .channel(channel)
        .on('broadcast', { event: '*' }, ({ payload }) => handler(payload as LiveEvent))
        .subscribe();
      return () => void client.removeChannel(ch);
    },
  };
}
