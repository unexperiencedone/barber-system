'use client';
/**
 * Rows and pins know each other by salon id (M0-S, borrowed from Airbnb). A row carries `data-pin`, its map pin
 * `data-pin-node`. Hovering a row lifts its pin above the others; hovering a pin lights its row; picking a pin
 * scrolls its row into view and lights it for a moment. Mounted once on Home; mouse only (touch has no hover).
 */
import { useEffect } from 'react';
import { onPin, PIN_HOT, type PinHot } from '@/lib/pins';

const LIT_MS = 1600;

export function PinLink() {
  useEffect(() => {
    let lifted: string | null = null;
    let lit: ReturnType<typeof setTimeout> | undefined;

    const lift = (id: string | null) => {
      if (id === lifted) return;
      for (const el of document.querySelectorAll<HTMLElement>('[data-pin-node][data-lift]')) {
        delete el.dataset.lift;
        const m = el.closest<HTMLElement>('gmp-advanced-marker');
        if (m) m.style.zIndex = m.dataset.z ?? '';
      }
      lifted = id;
      if (!id) return;
      for (const el of document.querySelectorAll<HTMLElement>(`[data-pin-node="${CSS.escape(id)}"]`)) {
        el.dataset.lift = '';
        const m = el.closest<HTMLElement>('gmp-advanced-marker');
        if (m) {
          m.dataset.z ??= m.style.zIndex;
          m.style.zIndex = '100';
        }
      }
    };

    const light = (id: string | null) => {
      for (const el of document.querySelectorAll<HTMLElement>('[data-pin][data-hot]')) delete el.dataset.hot;
      if (id)
        for (const el of document.querySelectorAll<HTMLElement>(`[data-pin="${CSS.escape(id)}"]`))
          el.dataset.hot = '';
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const row = (e.target as Element | null)?.closest<HTMLElement>('[data-pin]');
      lift(row?.dataset.pin ?? null);
    };
    const fromMap = ({ id, picked }: PinHot) => {
      if (picked && id) {
        clearTimeout(lit);
        light(id);
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        document
          .querySelector(`[data-pin="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
        lit = setTimeout(() => {
          lit = undefined;
          light(null);
        }, LIT_MS);
      } else if (!lit) light(id);
    };

    document.addEventListener('pointerover', over);
    const off = onPin(PIN_HOT, fromMap);
    return () => {
      document.removeEventListener('pointerover', over);
      off();
      clearTimeout(lit);
    };
  }, []);
  return null;
}
