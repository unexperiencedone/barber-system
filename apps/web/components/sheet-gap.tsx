'use client';
/**
 * Keeps a full-screen map's bottom edge above the panel that sits over it, so Google's logo and data credit (bottom
 * left of every Google map) are never covered: Google's terms require them to stay visible. Sets `--sheet-h` on
 * <html> to the panel's live height.
 */
import { useEffect } from 'react';

export function SheetGap({ targetId }: { targetId: string }) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty('--sheet-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty('--sheet-h');
    };
  }, [targetId]);
  return null;
}
