import { Armchair, Check } from 'lucide-react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { Caption, DrawnIcon, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, SEAM_X } from '../theme';

export const SEAT_FRAMES = 100;

/** The thread arrives at a chair that draws itself; your token and chair time spring in; a tick lands on the chair. */
export function Seat() {
  const frame = useCurrentFrame();
  const tag = (label: string, value: string, at: number, accent = false) => (
    <div
      style={{
        ...springIn(frame, at),
        borderRadius: 20,
        padding: '12px 20px',
        background: C.chip,
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: FONT.label, fontSize: 12, letterSpacing: 3, color: C.ink, opacity: 0.6 }}>
        {label.toUpperCase()}
      </div>
      <div
        style={{ fontFamily: FONT.label, fontSize: 28, fontWeight: 700, color: accent ? C.thread : C.ink }}
      >
        {value}
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Caption step={copy.motion.seat.step} title={copy.motion.seat.title} />
      <Thread d={`M${SEAM_X} 1190 C${SEAM_X} 960 270 900 270 772`} start={0} end={22} />
      <div style={{ position: 'absolute', left: 140, top: 520, width: 260, height: 260 }}>
        <DrawnIcon icon={Armchair} at={20} dur={26} size={260} color={C.thread} strokeWidth={1.4} />
      </div>
      <div
        style={{
          ...springIn(frame, 58),
          position: 'absolute',
          left: 360,
          top: 510,
          width: 56,
          height: 56,
          borderRadius: 999,
          background: C.thread,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 40px -6px ${C.glow}`,
        }}
      >
        <Check size={32} color={C.onThread} strokeWidth={3.4} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: 990,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          gap: 14,
        }}
      >
        {tag(copy.motion.token, 'RPKV', 46, true)}
        {tag(copy.motion.chair, '1:00 AM', 52)}
      </div>
      <Thread d={`M270 528 C270 420 ${SEAM_X} 380 ${SEAM_X} 260 L${SEAM_X} -40`} start={76} end={98} />
    </AbsoluteFill>
  );
}
