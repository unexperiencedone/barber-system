import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { Caption, Chip, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, H, SEAM_X, W, clamp } from '../theme';

export const REACH_FRAMES = 112;
const YOU = { x: 180, y: 940 };
const PINS = [
  { x: 400, y: 560, time: '1:00 AM', best: true, at: 14 },
  { x: 120, y: 600, time: '1:20 AM', best: false, at: 18 },
  { x: 420, y: 790, time: '1:15 AM', best: false, at: 22 },
];
const STREETS = [
  'M0 760 L540 720',
  'M0 900 L540 880',
  'M180 380 L180 1170',
  'M320 380 L320 1170',
  'M60 1100 L520 420',
  'M0 600 L540 560',
];

/**
 * A quiet street plan; you pulse at the bottom; three salons pop up with their chair times. The slower roads trace
 * faint and dashed, then the thread takes the fastest one, a "5 MIN" tag lands on it, and the winner lights up.
 */
export function Reach() {
  const frame = useCurrentFrame();
  const pulse = (frame % 30) / 30;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, opacity: interpolate(frame, [0, 16], [0, 1], clamp) }}
      >
        {STREETS.map((d) => (
          <path key={d} d={d} stroke={C.chip} strokeWidth={14} strokeLinecap="round" fill="none" />
        ))}
      </svg>
      <Caption step={copy.motion.reach.step} title={copy.motion.reach.title} />

      <Thread d={`M${SEAM_X} 1190 C${SEAM_X} 1080 260 1040 ${YOU.x} ${YOU.y}`} start={0} end={18} />
      <Thread
        d={`M${YOU.x} ${YOU.y} L180 760 L120 700 L120 600`}
        start={24}
        end={46}
        dashed
        width={5}
        opacity={0.5}
      />
      <Thread d={`M${YOU.x} ${YOU.y} L300 900 L420 790`} start={26} end={46} dashed width={5} opacity={0.5} />
      <Thread
        d={`M${YOU.x} ${YOU.y} L180 770 Q180 750 200 740 L300 690 Q320 680 320 660 L320 600 Q320 580 340 575 L400 560`}
        start={32}
        end={66}
        width={8}
      />

      <Thread d={`M400 560 C400 420 ${SEAM_X} 380 ${SEAM_X} 260 L${SEAM_X} -40`} start={86} end={110} />

      {/* you */}
      <div
        style={{
          position: 'absolute',
          left: YOU.x - 40,
          top: YOU.y - 40,
          width: 80,
          height: 80,
          borderRadius: 999,
          border: `3px solid ${C.thread}`,
          opacity: 0.7 * (1 - pulse),
          scale: String(0.4 + pulse * 0.8),
        }}
      />
      <div
        style={{
          ...springIn(frame, 10),
          position: 'absolute',
          left: YOU.x - 13,
          top: YOU.y - 13,
          width: 26,
          height: 26,
          borderRadius: 999,
          background: C.thread,
          border: `5px solid ${C.ink}`,
        }}
      />

      {PINS.map((p) => (
        <div key={p.time}>
          <div
            style={{
              ...springIn(frame, p.at, 18, p.best ? 1 : 0.55),
              position: 'absolute',
              left: p.x - 10,
              top: p.y - 10,
              width: 20,
              height: 20,
              borderRadius: 999,
              background: p.best ? C.thread : C.ink,
            }}
          />
          <Chip
            style={{
              ...springIn(frame, p.at + 2),
              left: p.x,
              top: p.y - 42,
              background: p.best ? C.thread : C.chip,
              color: p.best ? C.onThread : C.ink,
              outline: p.best
                ? `${interpolate(frame, [66, 76], [0, 6], clamp)}px solid color-mix(in oklab, ${C.thread} 35%, transparent)`
                : undefined,
            }}
          >
            {p.time}
          </Chip>
        </div>
      ))}

      <Chip
        style={{
          ...springIn(frame, 62),
          left: 252,
          top: 708,
          background: C.ink,
          color: C.bg,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          padding: '8px 12px',
        }}
      >
        <span style={{ fontSize: 24 }}>5</span>
        <span style={{ fontSize: 11, letterSpacing: 3, marginTop: 3, fontFamily: FONT.label }}>
          {copy.motion.min}
        </span>
      </Chip>
    </AbsoluteFill>
  );
}
