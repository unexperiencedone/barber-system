import { cn } from '@barber/ui';
import { Bike, Clock } from 'lucide-react';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { copy } from '@/lib/copy';

/**
 * The landing hero's picture (M0-Z): what the app does, as a small living map (Citymapper / Uber style). Salons drop
 * in, your reach ring breathes, the road to the salon that seats you soonest draws itself and a rider travels it,
 * on a 7-second loop; the cards float above. Made-up place, made-up times. Colours are map tokens only.
 * Route and rider use SVG's own animation so they stay in step; reduced motion shows the finished picture.
 */
const W = 600;
const H = 460;
const YOU = { x: 180, y: 298 };
const SALON = { x: 311, y: 205 };
const ROUTE = `M ${YOU.x} ${YOU.y} C 230 297 270 297 303 296 C 306 262 309 236 ${SALON.x} ${SALON.y}`;
const LOOP = '7s';
const PINS = [
  { x: 92, y: 168 },
  { x: 258, y: 120 },
  { x: 300, y: 392 },
  { x: 120, y: 402 },
  { x: 472, y: 196 },
  { x: 534, y: 330 },
  { x: 404, y: 380 },
];
const at = (p: { x: number; y: number }): CSSProperties => ({
  left: `${(p.x / W) * 100}%`,
  top: `${(p.y / H) * 100}%`,
});

export function HeroScene({ seat, leave }: { seat: string; leave: string }) {
  const d = copy.landing.demo;
  return (
    <div className="scene relative aspect-[600/460] w-full overflow-hidden rounded-hero bg-map-land shadow-float">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
        {/* parks and blocks */}
        <ellipse cx="520" cy="400" rx="96" ry="58" className="fill-ok-bg" />
        <ellipse cx="70" cy="60" rx="90" ry="54" className="fill-ok-bg" />
        {/* roads: wide avenues, then side streets */}
        <g className="fill-none stroke-map-road" strokeLinecap="round">
          <path d="M -20 300 C 150 290 300 320 620 280" strokeWidth="20" />
          <path d="M -20 118 C 200 140 380 100 620 132" strokeWidth="16" />
          <path d="M 430 -20 L 452 480" strokeWidth="16" />
          <path d="M 300 480 C 305 300 312 200 318 -20" strokeWidth="11" />
          <path d="M 200 -20 C 214 120 180 220 140 480" strokeWidth="9" />
          <path d="M 452 230 C 520 236 560 250 620 246" strokeWidth="9" />
        </g>

        {/* how far a short ride gets you */}
        <circle
          cx={YOU.x}
          cy={YOU.y}
          r="168"
          className="animate-breathe fill-map-ring/15 stroke-map-ring [transform-box:fill-box] [transform-origin:center]"
          strokeWidth="2"
          strokeDasharray="6 8"
        />

        {/* salons */}
        {PINS.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="7"
            className="animate-drop fill-board stroke-map-road [transform-box:fill-box] [transform-origin:center]"
            strokeWidth="3"
            style={{ animationDelay: `${300 + i * 90}ms` }}
          />
        ))}

        {/* the road to the salon that seats you soonest: drawn, ridden, then again */}
        <path
          d={ROUTE}
          className="hidden fill-none stroke-primary motion-reduce:block"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={ROUTE}
          pathLength={1}
          className="fill-none stroke-primary motion-reduce:hidden"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="1"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="1;0;0;0"
            keyTimes="0;0.3;0.9;1"
            dur={LOOP}
            repeatCount="indefinite"
          />
          <animate
            attributeName="opacity"
            values="1;1;1;0"
            keyTimes="0;0.3;0.9;1"
            dur={LOOP}
            repeatCount="indefinite"
          />
        </path>
        <circle r="7" className="fill-live stroke-primary motion-reduce:hidden" strokeWidth="3" opacity="0">
          <animateMotion
            path={ROUTE}
            keyPoints="0;0;1;1"
            keyTimes="0;0.3;0.75;1"
            calcMode="linear"
            dur={LOOP}
            repeatCount="indefinite"
          />
          <animate
            attributeName="opacity"
            values="0;0;1;1;0"
            keyTimes="0;0.3;0.33;0.9;1"
            dur={LOOP}
            repeatCount="indefinite"
          />
        </circle>

        {/* the salon */}
        <circle
          cx={SALON.x}
          cy={SALON.y}
          r="13"
          className="animate-drop fill-primary stroke-map-road [transform-box:fill-box] [transform-origin:center]"
          strokeWidth="4"
          style={{ animationDelay: '900ms' }}
        />

        {/* you */}
        <circle
          cx={YOU.x}
          cy={YOU.y}
          r="22"
          className="animate-[ripple_2.4s_ease-out_infinite] fill-live/40 [transform-box:fill-box] [transform-origin:center]"
        />
        <circle cx={YOU.x} cy={YOU.y} r="10" className="fill-live stroke-primary" strokeWidth="4" />
      </svg>

      {/* labels and cards over the map */}
      <span
        className="absolute -translate-x-1/2 translate-y-5 animate-pop rounded-pill bg-board px-2.5 py-1 font-label text-xs font-bold text-on-board"
        style={{ ...at(YOU), animationDelay: '200ms' }}
      >
        {d.you}
      </span>
      <span
        className="absolute flex -translate-x-1/2 -translate-y-[calc(100%+1.1rem)] animate-pop items-center gap-1.5 rounded-pill bg-primary px-3 py-1.5 font-label text-xs font-bold whitespace-nowrap text-on-primary shadow-float"
        style={{ ...at(SALON), animationDelay: '1100ms' }}
      >
        <Bike aria-hidden className="size-3.5" />
        {d.ride}
      </span>

      <div
        className="absolute top-[5%] left-[4%] animate-rise rounded-card bg-surface/95 px-4 py-3 shadow-float backdrop-blur"
        style={{ animationDelay: '600ms' }}
      >
        <div className="animate-float">
          <p className="font-label text-[11px] font-bold tracking-wide text-text-muted uppercase">
            {d.leave}
          </p>
          <p className="text-2xl font-extrabold text-primary tabular-nums">{leave}</p>
        </div>
      </div>

      <div
        className="absolute right-[4%] bottom-[5%] w-[88%] sm:w-[min(19rem,62%)] animate-rise"
        style={{ animationDelay: '1300ms' }}
      >
        <div className="animate-float rounded-card bg-surface/95 p-3 shadow-float backdrop-blur [animation-delay:1.5s]">
          <div className="flex items-center gap-3">
            <Image
              src="/shops/royal-hair.jpg"
              alt=""
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-md object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{d.shop}</p>
              <p className={cn('inline-flex items-center gap-1 text-sm font-semibold text-ok')}>
                <Clock aria-hidden className="size-3.5" />
                {d.wait}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-label text-[10px] font-bold text-text-muted uppercase">{d.seat}</p>
              <p className="text-lg font-extrabold tabular-nums">{seat}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
