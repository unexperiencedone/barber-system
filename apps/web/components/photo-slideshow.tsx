'use client';
/**
 * Salon photos as a slideshow (user's sketch, 1 Dec 2026): swipe, or it moves on by itself every few seconds.
 * It stops moving once the person touches it, and never moves for people who prefer reduced motion.
 */
import { cn } from '@barber/ui';
import { useEffect, useRef, useState } from 'react';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';

const EVERY_MS = 4000;

export function PhotoSlideshow({ photos, name }: { photos: readonly string[]; name: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const slides = photos.length ? photos : [''];

  // which slide is showing, from the scroll position (swipes and auto-advance alike)
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (held || slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      const el = track.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    }, EVERY_MS);
    return () => clearInterval(id);
  }, [held, slides.length]);

  const go = (i: number) => {
    setHeld(true);
    const el = track.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div>
      <div
        className="relative -mx-4 lg:mx-0 lg:overflow-hidden lg:rounded-hero lg:shadow-card"
        onPointerDown={() => setHeld(true)}
      >
        <ul ref={track} aria-label={name} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
          {slides.map((src, i) => (
            <li
              key={src || i}
              className="w-full shrink-0 snap-center"
              aria-label={copy.shop.slide(i + 1, slides.length)}
            >
              <ShopPhoto
                photos={src ? [src] : []}
                alt={`Inside ${name}`}
                sizes="(max-width: 448px) 100vw, (max-width: 1023px) 448px, 640px"
                priority={i === 0}
                className="aspect-[4/3] w-full rounded-none"
              />
            </li>
          ))}
        </ul>
        {slides.length > 1 && (
          <span
            aria-hidden
            className="absolute top-3 right-3 rounded-pill bg-board/60 px-2.5 py-1 font-label text-xs font-bold text-on-board tabular-nums backdrop-blur-sm"
          >
            {at + 1}/{slides.length}
          </span>
        )}
        {slides.length > 1 && (
          <div aria-hidden className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {slides.map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 rounded-pill bg-surface shadow-card transition-all duration-300',
                  i === at ? 'w-5' : 'w-1.5 opacity-60',
                )}
              />
            ))}
          </div>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto" aria-label={copy.shop.photos}>
          {photos.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={copy.shop.slide(i + 1, photos.length)}
                aria-current={i === at ? 'true' : undefined}
                className={cn(
                  'block overflow-hidden rounded-md transition-[box-shadow,opacity] duration-200',
                  i === at ? 'ring-2 ring-primary' : 'opacity-70',
                )}
              >
                <ShopPhoto photos={[src]} alt="" sizes="64px" className="size-14 rounded-none" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
