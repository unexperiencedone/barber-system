import { Scissors } from 'lucide-react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { copy } from '../../lib/copy';
import { DrawnIcon, Wordmark, rise, springIn } from '../parts';
import { Thread } from '../thread';
import { C, FONT, SEAM_X } from '../theme';

export const FINALE_FRAMES = 90;

/** The thread comes home: it sweeps in and settles as the line under the name. */
export function Finale({ appName = 'SalonChalo' }: { appName?: string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Thread d={`M${SEAM_X} 1190 C${SEAM_X} 940 90 860 90 712 L450 712`} start={0} end={34} width={6} />
      <div
        style={{
          ...springIn(frame, 24),
          position: 'absolute',
          left: 222,
          top: 470,
          width: 96,
          height: 96,
          borderRadius: 999,
          background: C.thread,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 60px -8px ${C.glow}`,
        }}
      >
        <DrawnIcon icon={Scissors} at={30} size={46} color={C.onThread} strokeWidth={2.4} />
      </div>
      <div
        style={{ position: 'absolute', top: 618, width: '100%', display: 'flex', justifyContent: 'center' }}
      >
        <Wordmark text={appName} at={30} size={56} />
      </div>
      <div
        style={{
          ...rise(frame, 46),
          position: 'absolute',
          top: 748,
          width: '100%',
          textAlign: 'center',
          color: C.ink,
          fontFamily: FONT.display,
          fontSize: 24,
        }}
      >
        {copy.intro}
      </div>
    </AbsoluteFill>
  );
}
