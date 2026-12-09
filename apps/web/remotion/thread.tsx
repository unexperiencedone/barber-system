import { evolvePath, getLength, getPointAtLength } from '@remotion/paths';
import { interpolate, useCurrentFrame } from 'remotion';
import { C, H, W, clamp, glide } from './theme';

/**
 * The thread: one mint stroke drawn along `d` between frames `start` and `end`, with a bright head that leads it and
 * a soft glow, so the eye follows the line like a guide's finger.
 */
export function Thread({
  d,
  start,
  end,
  width = 7,
  color = C.thread,
  head = true,
  dashed = false,
  opacity = 1,
}: {
  d: string;
  start: number;
  end: number;
  width?: number;
  color?: string;
  head?: boolean;
  /** A faint dashed road (the slower alternatives). */
  dashed?: boolean;
  opacity?: number;
}) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, end], [0, 1], { ...clamp, easing: glide });
  if (p <= 0) return null;
  const length = getLength(d);
  const tip = getPointAtLength(d, Math.max(0.5, p * length));
  const draw = evolvePath(p, d);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', opacity }}
    >
      {dashed ? (
        // a dashed road can't also use the dash trick to draw itself, so it is revealed by a mask instead
        <>
          <mask id={`m-${start}-${end}-${d.length}`}>
            <path
              d={d}
              fill="none"
              stroke="white"
              strokeWidth={width + 4}
              strokeLinecap="round"
              strokeDasharray={draw.strokeDasharray}
              strokeDashoffset={draw.strokeDashoffset}
            />
          </mask>
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray="2 14"
            mask={`url(#m-${start}-${end}-${d.length})`}
          />
        </>
      ) : (
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={draw.strokeDasharray}
          strokeDashoffset={draw.strokeDashoffset}
          style={{ filter: `drop-shadow(0 0 ${width * 1.4}px ${C.glow})` }}
        />
      )}
      {head && tip && !dashed && p < 1 && (
        <>
          <circle cx={tip.x} cy={tip.y} r={width * 2.4} fill={C.glow} opacity={0.6} />
          <circle cx={tip.x} cy={tip.y} r={width * 0.95} fill={color} />
        </>
      )}
    </svg>
  );
}
