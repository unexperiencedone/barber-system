import { cn } from '../cn';

/**
 * A2 tracker ring: "minutes until you leave". `fraction` = share of the countdown remaining (0–1).
 * The label is always text, so the ring isn't the only signal.
 */
export function CountdownRing({
  fraction,
  label,
  caption,
  className,
}: {
  fraction: number;
  label: string;
  caption: string;
  className?: string;
}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, Math.max(0, fraction));
  return (
    <div
      className={cn('relative mx-auto size-44', className)}
      role="timer"
      aria-label={`${label} ${caption}`}
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-border" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-action"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - f)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold tabular-nums">{label}</span>
        <span className="max-w-24 text-center text-xs leading-tight text-text-muted">{caption}</span>
      </div>
    </div>
  );
}
