import { Audio } from '@remotion/media';
import { Check } from 'lucide-react';
import { AbsoluteFill, Interactive, interpolate, random, staticFile, useCurrentFrame } from 'remotion';
import { copy } from '../lib/copy';
import { DrawnIcon, rise, springIn } from './parts';
import { Thread } from './thread';
import { C, FONT, clamp, glide } from './theme';

export const BOOKED_FRAMES = 108;
export type BookedProps = { code: string; shop: string; chairAt: string; leaveAt: string | null };

const CX = 270;
const CY = 470;
const R = 90;
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  angle: (i / 16) * Math.PI * 2 + (random(`a${i}`) - 0.5) * 0.4,
  reach: 140 + random(`r${i}`) * 60,
  size: 6 + random(`s${i}`) * 8,
  bright: i % 3 === 0,
}));

/**
 * After Confirm (decision M0-R): the thread shoots up and closes a ring, the ring fills, the chime rings, ripples and
 * sparks go out, the tick draws itself, then the token and chair time spring in. Sound: our own chime
 * (scripts/make-chime.mjs), nothing borrowed from another app.
 */
export function Booked({ code, shop, chairAt, leaveAt }: BookedProps) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg, color: C.ink, fontFamily: FONT.display }}>
      <Audio src={staticFile('sounds/booked.wav')} from={16} />
      {[20, 32].map((at) => (
        <div
          key={at}
          style={{
            position: 'absolute',
            left: CX - R,
            top: CY - R,
            width: R * 2,
            height: R * 2,
            borderRadius: 999,
            border: `3px solid ${C.thread}`,
            opacity: interpolate(frame, [at, at + 36], [0.6, 0], clamp),
            scale: interpolate(frame, [at, at + 36], [1, 2.5], { ...clamp, easing: glide }),
          }}
        />
      ))}
      {SPARKS.map((s, i) => {
        const p = interpolate(frame, [20, 50], [0, 1], { ...clamp, easing: glide });
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: CX + Math.cos(s.angle) * s.reach * p - s.size / 2,
              top: CY + Math.sin(s.angle) * s.reach * p - s.size / 2,
              width: s.size,
              height: s.size,
              borderRadius: 999,
              background: s.bright ? C.thread : C.live,
              opacity: interpolate(frame, [20, 26, 50], [0, 1, 0], clamp),
            }}
          />
        );
      })}
      <Thread
        d={`M${CX} 1190 L${CX} ${CY + R} A${R} ${R} 0 1 1 ${CX} ${CY - R} A${R} ${R} 0 1 1 ${CX} ${CY + R}`}
        start={0}
        end={18}
        opacity={interpolate(frame, [20, 32], [1, 0], clamp)}
      />
      <Interactive.Div
        name="Disc"
        style={{
          ...springIn(frame, 16),
          position: 'absolute',
          left: CX - R,
          top: CY - R,
          width: R * 2,
          height: R * 2,
          borderRadius: 999,
          background: C.thread,
          boxShadow: `0 0 90px -8px ${C.glow}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <DrawnIcon icon={Check} at={24} dur={16} size={96} color={C.onThread} strokeWidth={3.2} />
      </Interactive.Div>

      <div style={{ ...rise(frame, 32), position: 'absolute', top: 610, width: '100%', textAlign: 'center' }}>
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1 }}>{copy.booked.title}</div>
        <div style={{ ...rise(frame, 36, 16, 0.7), fontSize: 24, marginTop: 4 }}>{shop}</div>
      </div>
      <div
        style={{
          position: 'absolute',
          top: 790,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          gap: 14,
        }}
      >
        {[
          { label: copy.booked.token, value: code, accent: true, at: 42 },
          { label: copy.booked.chair, value: chairAt, accent: false, at: 46 },
        ].map((t) => (
          <div
            key={t.label}
            style={{
              ...springIn(frame, t.at),
              borderRadius: 20,
              padding: '12px 22px',
              background: C.chip,
              textAlign: 'center',
            }}
          >
            <div style={{ fontFamily: FONT.label, fontSize: 12, letterSpacing: 3, opacity: 0.6 }}>
              {t.label.toUpperCase()}
            </div>
            <div
              style={{
                fontFamily: FONT.label,
                fontSize: 30,
                fontWeight: 700,
                color: t.accent ? C.thread : C.ink,
                letterSpacing: t.accent ? 2 : 0,
              }}
            >
              {t.value}
            </div>
          </div>
        ))}
      </div>
      {leaveAt && (
        <div
          style={{
            ...rise(frame, 54, 16, 0.8),
            position: 'absolute',
            top: 930,
            width: '100%',
            textAlign: 'center',
            fontSize: 22,
          }}
        >
          {copy.booked.leave(leaveAt)}
        </div>
      )}
      <div
        style={{
          ...rise(frame, 70, 16, 0.5),
          position: 'absolute',
          bottom: 70,
          width: '100%',
          textAlign: 'center',
          fontSize: 17,
        }}
      >
        {copy.booked.tap}
      </div>
    </AbsoluteFill>
  );
}
