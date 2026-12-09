'use client';
/**
 * Keeps a full-screen map's bottom edge above the panel that sits over it, so Google's logo and data credit (bottom
 * left of every Google map) are never covered: Google's terms require them to stay visible. Sets `--sheet-h` on
 * <html> to the panel's live height. With `name`, measures something else into another variable (e.g. the floating
 * late-message card, so the sheet can scroll its last rows clear of it).
 */
import { useEffect } from 'react';

export function SheetGap({ targetId, name = '--sheet-h' }: { targetId: string; name?: string }) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty(name, `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty(name);
    };
  }, [targetId, name]);
  return null;
}
