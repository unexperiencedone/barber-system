import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { Caption, rise, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, SEAM_X, clamp, glide } from '../theme';

export const LEAVE_FRAMES = 100;
const R = 160;
const CX = 270;
const CY = 640;

/**
 * The thread winds a clock ring; inside, "Leave in" counts five minutes down to "Now". Under it the leave → arrive
 * row, with a dot riding the dashes from your door to the chair.
 */
export function Leave() {
  const frame = useCurrentFrame();
  const secs = Math.round(interpolate(frame, [50, 78], [300, 0], { ...clamp, easing: glide }));
  const done = frame >= 78;
  const ride = interpolate(frame, [62, 92], [0, 1], { ...clamp, easing: glide });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Caption step={copy.motion.leave.step} title={copy.motion.leave.title} />
      <svg viewBox="0 0 540 1170" style={{ position: 'absolute', inset: 0 }}>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.chip} strokeWidth={7} />
      </svg>
      <Thread d={`M${SEAM_X} 1190 C${SEAM_X} 1010 ${CX} 990 ${CX} ${CY + R}`} start={0} end={20} />
      <Thread
        d={`M${CX} ${CY + R} A${R} ${R} 0 1 1 ${CX} ${CY - R} A${R} ${R} 0 1 1 ${CX} ${CY + R}`}
        start={18}
        end={50}
      />
      <div
        style={{
          position: 'absolute',
          top: CY - 70,
          width: '100%',
          textAlign: 'center',
          color: C.ink,
          fontFamily: FONT.display,
        }}
      >
        <div
          style={{
            ...rise(frame, 36, 16, 0.6),
            fontFamily: FONT.label,
            fontSize: 15,
            letterSpacing: 3,
            textTransform: 'uppercase',
          }}
        >
          {copy.motion.leaveIn}
        </div>
        <div
          style={{
            ...(done ? springIn(frame, 78, 14) : rise(frame, 40)),
            fontFamily: FONT.label,
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.15,
            color: done ? C.thread : C.ink,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {done ? copy.motion.now : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}
        </div>
      </div>

      <div
        style={{
          ...rise(frame, 54),
          position: 'absolute',
          left: 50,
          right: 50,
          top: 880,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          color: C.ink,
          fontFamily: FONT.label,
        }}
      >
        <div>
          <div style={{ fontSize: 13, letterSpacing: 2, opacity: 0.6 }}>
            {copy.motion.leaveAt.toUpperCase()}
          </div>
          <div style={{ fontSize: 30, fontWeight: 700 }}>12:35</div>
        </div>
        <div style={{ position: 'relative', flex: 1, height: 4, marginTop: 18 }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `repeating-linear-gradient(90deg, ${C.chip} 0 8px, transparent 8px 16px)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: -7,
              left: `${ride * 100}%`,
              width: 18,
              height: 18,
              marginLeft: -9,
              borderRadius: 999,
              background: C.thread,
              boxShadow: `0 0 16px ${C.glow}`,
            }}
          />
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, letterSpacing: 2, opacity: 0.6 }}>
            {copy.motion.arriveAt.toUpperCase()}
          </div>
          <div style={{ fontSize: 30, fontWeight: 700, color: C.thread }}>12:40</div>
        </div>
      </div>

      <Thread
        d={`M${CX} ${CY - R} C${CX} 380 ${SEAM_X} 360 ${SEAM_X} 240 L${SEAM_X} -40`}
        start={80}
        end={98}
      />
    </AbsoluteFill>
  );
}
