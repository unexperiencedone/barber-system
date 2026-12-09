'use client';
/**
 * The booking steps' submit button: while the server works it shows three soft dots in place of the label, so the
 * tap always answers at once (holding a slot or confirming takes a second).
 */
import { cn } from '@barber/ui';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { copy } from '@/lib/copy';

export function ConfirmButton({
  children,
  className,
  disabled,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className={cn(className, 'min-w-32')}
    >
      {pending ? (
        <span className="flex items-center gap-1" aria-label={copy.booking.working}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              aria-hidden
              style={{ animationDelay: `${i * 120}ms` }}
              className="size-1.5 animate-bounce rounded-pill bg-on-primary"
            />
          ))}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
