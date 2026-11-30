'use client';
import { createSupabaseLive } from '@barber/db';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { supabaseBrowser } from '@/lib/supabase/browser';

/**
 * Keeps a server-rendered screen live: re-renders on any event on its channels (D1, ids only → refetch)
 * and every `everyMs` so countdowns move even when nothing is published.
 */
export function LiveRefresh({ channels, everyMs = 30_000 }: { channels: string[]; everyMs?: number }) {
  const router = useRouter();
  const key = channels.join(',');
  useEffect(() => {
    const live = createSupabaseLive(supabaseBrowser());
    const offs = key
      .split(',')
      .filter(Boolean)
      .map((c) => live.subscribe(c, () => router.refresh()));
    const timer = setInterval(() => router.refresh(), everyMs);
    return () => {
      clearInterval(timer);
      offs.forEach((off) => off());
    };
  }, [key, everyMs, router]);
  return null;
}
