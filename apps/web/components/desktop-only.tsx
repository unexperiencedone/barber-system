'use client';
/**
 * Renders its children only on wide screens (≥ 1024 px). For things that cost money or battery when they mount,
 * such as a second Google map, so phones (which have a List / Map switch instead) never load them.
 */
import { useSyncExternalStore, type ReactNode } from 'react';

const QUERY = '(min-width: 1024px)';
const subscribe = (cb: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

/** True on wide screens (≥ 1024 px); false on the server and first paint. */
export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false, // server and first paint: nothing, so phones never mount it
  );

export function DesktopOnly({ children }: { children: ReactNode }) {
  return useWide() ? children : null;
}
