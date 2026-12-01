'use client';

import { cn } from '@barber/ui';
import { useState } from 'react';
import { useFormStatus } from 'react-dom';

/**
 * A submit button that asks once in place ("Tap again to cancel") instead of a browser dialog. Pending state
 * comes from the parent <form action>.
 */
export function ConfirmSubmit({
  label,
  confirmLabel,
  className,
  disabled,
}: {
  label: string;
  confirmLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(!confirmLabel);
  const { pending } = useFormStatus();
  return (
    <button
      type={armed ? 'submit' : 'button'}
      onClick={armed ? undefined : () => setArmed(true)}
      onBlur={() => confirmLabel && setArmed(false)}
      disabled={disabled || pending}
      aria-busy={pending}
      className={cn(className, pending && 'opacity-70')}
    >
      {pending ? '…' : armed && confirmLabel ? confirmLabel : label}
    </button>
  );
}
