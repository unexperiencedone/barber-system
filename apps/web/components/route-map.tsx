import type { LatLng } from '@barber/core';
import { copy } from '@/lib/copy';

const W = 350;
const H = 112;

/**
 * Key-free route sketch from you to one shop (the live card's "Route & ETA" panel, C2 "How to reach").
 * The two points keep their real bearing; the line is a schematic, not turn-by-turn directions.
 */
export function RouteMap({ from, to, shopName }: { from: LatLng; to: LatLng; shopName: string }) {
  const kmPerDegLng = 111.32 * Math.cos((from.lat * Math.PI) / 180);
  const dx = (to.lng - from.lng) * kmPerDegLng;
  const dy = (from.lat - to.lat) * 110.57;
  const len = Math.hypot(dx, dy) || 1;
  // fit the bearing inside the panel, leaving room for the labels
  const sx = 48 + ((dx / len + 1) / 2) * (W - 96);
  const sy = 26 + ((dy / len + 1) / 2) * (H - 52);
  const [ax, ay] = [W - sx, H - sy]; // you sit opposite the shop
  const mx = (ax + sx) / 2 + (sy - ay) * 0.25;
  const my = (ay + sy) / 2 + (ax - sx) * 0.25;
  return (
    <div className="relative h-28 overflow-hidden rounded-md bg-map-land shadow-[inset_0_0_0_1px_var(--color-glass-edge)]">
      <svg viewBox={`0 0 ${W} ${H}`} className="size-full" aria-hidden preserveAspectRatio="none">
        <g className="stroke-map-road" strokeLinecap="round" fill="none">
          <path d={`M-10 ${H * 0.72} H${W + 10}`} strokeWidth="12" />
          <path d={`M${W * 0.3} -10 V${H + 10}`} strokeWidth="10" />
          <path d={`M${W * 0.72} -10 V${H + 10}`} strokeWidth="10" />
          <path d={`M-10 ${H * 0.22} L${W + 10} ${H * 0.4}`} strokeWidth="8" />
        </g>
        <path
          d={`M${ax} ${ay} Q${mx} ${my} ${sx} ${sy}`}
          className="fill-none stroke-primary"
          strokeWidth="4"
          strokeDasharray="6 4"
          strokeLinecap="round"
        />
        <circle cx={ax} cy={ay} r="6" className="fill-primary stroke-map-road" strokeWidth="2.5" />
        <circle cx={sx} cy={sy} r="7" className="fill-board stroke-board-accent" strokeWidth="2.5" />
      </svg>
      <span className="absolute bottom-1.5 left-2 flex items-center gap-1 rounded-sm bg-surface px-1.5 py-0.5 text-[10px] font-extrabold shadow-card">
        <span className="size-1.5 rounded-pill bg-primary" /> {copy.live.you}
      </span>
      <span className="absolute top-1.5 right-2 flex items-center gap-1 rounded-sm bg-board px-1.5 py-0.5 text-[10px] font-extrabold text-on-board">
        <span className="size-1.5 rounded-pill bg-board-accent" /> {shopName}
      </span>
    </div>
  );
}
