'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from 'react';

/** Rises into view once, the first time it scrolls on screen (CSS in globals.css, landing page M0-Z). */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'li';
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.in = '';
        seen.disconnect();
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <Tag
      ref={ref as Ref<HTMLDivElement & HTMLLIElement>}
      data-reveal
      className={className}
      style={{ '--d': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
