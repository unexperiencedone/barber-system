import { Scissors } from 'lucide-react';
import { AbsoluteFill, Interactive, interpolate, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { DrawnIcon, Wordmark, rise, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, SEAM_X, clamp } from '../theme';

export const OPEN_FRAMES = 78;

/** The thread rises, loops into the logo disc, the scissors draw, the name rises; then (in the guide) it leaves. */
export function Open({ exit = true, appName = 'SalonChalo' }: { exit?: boolean; appName?: string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 44%, ${C.glow} 0%, transparent 46%)`,
          opacity: interpolate(frame, [20, 40, 78], [0, 0.35, 0.2], clamp),
        }}
      />
      {exit && <Thread d={`M270 430 C270 300 ${SEAM_X} 260 ${SEAM_X} -40`} start={56} end={76} />}
      <Thread d="M270 1190 L270 610 A90 90 0 1 1 270 430 A90 90 0 1 1 270 610" start={0} end={28} />
      <Interactive.Div
        name="Logo"
        style={{
          ...springIn(frame, 24),
          position: 'absolute',
          left: 180,
          top: 430,
          width: 180,
          height: 180,
          borderRadius: 999,
          background: C.thread,
          boxShadow: `0 0 90px -10px ${C.glow}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <DrawnIcon icon={Scissors} at={30} size={84} color={C.onThread} strokeWidth={2.3} />
      </Interactive.Div>
      <div
        style={{ position: 'absolute', top: 660, width: '100%', display: 'flex', justifyContent: 'center' }}
      >
        <Wordmark text={appName} at={36} />
      </div>
      <div
        style={{
          ...rise(frame, 52, 16, 0.7),
          position: 'absolute',
          top: 740,
          width: '100%',
          textAlign: 'center',
          color: C.ink,
          fontFamily: FONT.display,
          fontSize: 22,
        }}
      >
        {copy.intro}
      </div>
    </AbsoluteFill>
  );
}
