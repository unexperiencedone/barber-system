import { AlertTriangle, CheckCircle2, Clock, Coffee, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export type StatusTone = 'ok' | 'warn' | 'late' | 'neutral';

const TONES: Record<StatusTone, { className: string; icon: LucideIcon }> = {
  ok: { className: 'bg-ok-bg text-ok', icon: CheckCircle2 },
  warn: { className: 'bg-warn-bg text-warn', icon: Clock },
  late: { className: 'bg-late-bg text-late', icon: AlertTriangle },
  neutral: { className: 'bg-neutral-badge-bg text-neutral-badge', icon: Coffee },
};

/** Status is never shown by colour alone: every badge has an icon AND text. */
export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  const { className: toneClass, icon: Icon } = TONES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-sm font-semibold',
        toneClass,
        className,
      )}
    >
      <Icon aria-hidden className="size-4" />
      {children}
    </span>
  );
}
