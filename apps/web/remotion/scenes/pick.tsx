import { Check } from 'lucide-react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { Caption, rise, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, SEAM_X, clamp } from '../theme';

export const PICK_FRAMES = 84;
const CHIPS = [
  { label: 'Haircut', price: '₹120' },
  { label: 'Cut + Beard', price: '₹180' },
  { label: 'Beard', price: '₹60' },
  { label: 'Facial', price: '₹250' },
];
const BOX = { w: 210, h: 76, cols: [45, 285], rows: [500, 600] };

/** Service chips rise in; the thread runs up and wraps the first one as its mint outline, and the tick springs in. */
export function Pick() {
  const frame = useCurrentFrame();
  const picked = interpolate(frame, [40, 50], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Caption step={copy.motion.pick.step} title={copy.motion.pick.title} />
      {CHIPS.map((c, i) => (
        <div
          key={c.label}
          style={{
            ...rise(frame, 6 + i * 3),
            position: 'absolute',
            left: BOX.cols[i % 2],
            top: BOX.rows[Math.floor(i / 2)],
            width: BOX.w,
            height: BOX.h,
            borderRadius: 38,
            background: i === 0 ? `color-mix(in oklab, ${C.thread} ${picked * 16}%, ${C.chip})` : C.chip,
            color: C.ink,
            fontFamily: FONT.display,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            paddingLeft: 26,
          }}
        >
          <span style={{ fontSize: 21, fontWeight: 700 }}>{c.label}</span>
          <span style={{ fontFamily: FONT.label, fontSize: 15, opacity: 0.6 }}>{c.price}</span>
        </div>
      ))}
      <Thread
        d={`M${SEAM_X} 1190 C${SEAM_X} 900 150 820 150 576 L217 576 A38 38 0 0 0 217 500 L83 500 A38 38 0 0 0 83 576 L150 576`}
        start={4}
        end={44}
        width={6}
      />
      <div
        style={{
          ...springIn(frame, 44),
          position: 'absolute',
          left: 196,
          top: 518,
          width: 40,
          height: 40,
          borderRadius: 999,
          background: C.thread,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Check size={24} color={C.onThread} strokeWidth={3.4} />
      </div>
      <Thread
        d={`M150 500 C150 430 ${SEAM_X} 420 ${SEAM_X} 300 L${SEAM_X} -40`}
        start={58}
        end={82}
        width={6}
      />
    </AbsoluteFill>
  );
}
