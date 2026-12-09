import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { Interactive, interpolate, useCurrentFrame } from 'remotion';
import { C, FONT, clamp, glide, pop } from './theme';

/** Rises 18 px and fades in from `at` (frames), up to opacity `to`. */
export const rise = (frame: number, at: number, dur = 16, to = 1): CSSProperties => ({
  opacity: interpolate(frame, [at, at + dur], [0, to], { ...clamp, easing: glide }),
  translate: interpolate(frame, [at, at + dur], ['0px 18px', '0px 0px'], { ...clamp, easing: glide }),
});

/** Springs in from small at `at`, up to opacity `to`. */
export const springIn = (frame: number, at: number, dur = 18, to = 1): CSSProperties => ({
  opacity: interpolate(frame, [at, at + 4], [0, to], clamp),
  scale: interpolate(frame, [at, at + dur], [0.4, 1], { ...clamp, easing: pop, output: 'perceptual-scale' }),
});

/** The step label and the line of copy at the top of each guide scene. */
export function Caption({ step, title }: { step: string; title: string }) {
  const frame = useCurrentFrame();
  return (
    <Interactive.Div
      name="Caption"
      style={{ position: 'absolute', left: 44, right: 120, top: 128, color: C.ink, fontFamily: FONT.display }}
    >
      <div
        style={{
          ...rise(frame, 4),
          fontFamily: FONT.label,
          fontSize: 15,
          letterSpacing: 3,
          color: C.thread,
          textTransform: 'uppercase',
          fontWeight: 700,
        }}
      >
        {step}
      </div>
      <div style={{ ...rise(frame, 8, 20), marginTop: 14, fontSize: 40, lineHeight: 1.12, fontWeight: 800 }}>
        {title}
      </div>
    </Interactive.Div>
  );
}

/** "SalonChalo", letter by letter. */
export function Wordmark({ text, at, size = 52 }: { text: string; at: number; size?: number }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: 'flex', fontFamily: FONT.display, fontWeight: 800, fontSize: size, color: C.ink }}>
      {[...text].map((ch, i) => (
        <span key={i} style={rise(frame, at + i * 1.3, 14)}>
          {ch}
        </span>
      ))}
    </div>
  );
}

/** A lucide icon that draws itself: dash values set on the <svg> are inherited by its paths. */
export function DrawnIcon({
  icon: Icon,
  at,
  dur = 20,
  size,
  color,
  strokeWidth = 2,
}: {
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number; style?: CSSProperties }>;
  at: number;
  dur?: number;
  size: number;
  color: string;
  strokeWidth?: number;
}) {
  const frame = useCurrentFrame();
  return (
    <Icon
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      style={{
        strokeDasharray: 64,
        strokeDashoffset: interpolate(frame, [at, at + dur], [64, 0], { ...clamp, easing: glide }),
      }}
    />
  );
}

/** Small dark chip, as on the app's map ("5 MIN", chair times). */
export function Chip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: 'absolute',
        borderRadius: 14,
        padding: '8px 14px',
        background: C.chip,
        color: C.ink,
        fontFamily: FONT.label,
        fontWeight: 700,
        fontSize: 18,
        boxShadow: `0 10px 24px -14px ${C.ink}`,
        translate: '-50% -50%',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
