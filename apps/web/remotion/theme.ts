import { Easing } from 'remotion';

/**
 * SalonChalo motion (decision M0-R). One idea runs through every film: a single mint line, the "thread", that never
 * lifts. It draws the logo, picks your service, becomes your road to the chair, winds the leave-time clock, and
 * closes as the tick. Between scenes the camera follows it upward, so the whole guide reads as one journey.
 *
 * Portrait frame (phone ratio). Colours and fonts are the app's own CSS variables (tokens.css, next/font), so the
 * films always match the app; Remotion Studio loads the same tokens through Tailwind (remotion.config.ts).
 */
export const FPS = 30;
export const W = 540;
export const H = 1170;
/** Where the thread leaves the top of one scene and enters the bottom of the next (they meet in the slide). */
export const SEAM_X = 470;

/** On the app's white page (user, 5 Dec 2026): deep green thread, soft mint glow, dark text. */
export const C = {
  bg: 'var(--color-bg)',
  chip: 'var(--color-surface-high)',
  ink: 'var(--color-text)',
  thread: 'var(--color-primary)',
  onThread: 'var(--color-on-primary)',
  glow: 'var(--color-live)',
  live: 'var(--color-live)',
  warn: 'var(--color-warn)',
} as const;

export const FONT = {
  display: 'var(--font-display), var(--font-sans), system-ui, sans-serif',
  label: 'var(--font-label), ui-monospace, monospace',
} as const;

/** Things that travel: long, soft ease-out (same curve as the app's --ease-glide). */
export const glide = Easing.bezier(0.16, 1, 0.3, 1);
/** Things that appear: a spring with a small overshoot (the app's --ease-spring feel). */
export const pop = Easing.spring({ damping: 12, mass: 0.6, stiffness: 140 });
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
