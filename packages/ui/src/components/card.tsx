import type { ComponentProps } from 'react';
import { cn } from '../cn';

export const Card = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn('rounded-card bg-surface p-4 text-text shadow-card', className)} {...props} />
);

/** Small uppercase section label ("FREE NEAR YOU"). */
export const SectionLabel = ({ className, ...props }: ComponentProps<'h2'>) => (
  <h2 className={cn('text-sm font-bold tracking-wide text-text-muted uppercase', className)} {...props} />
);
