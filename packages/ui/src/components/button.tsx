import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../cn';

/** shadcn Button, re-themed with semantic tokens. Every size meets the tap-target rule (≥ 48 px, Counter ≥ 56 px). */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md px-4 font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** Book, Paid & Done, Start next */
        action: 'bg-action text-on-action hover:bg-action/90',
        /** navigation, tiles, secondary actions */
        primary: 'bg-primary text-on-primary hover:bg-primary/90',
        /** outlined: Cancel, Rebook, + Service */
        secondary: 'border border-border bg-bg text-text hover:bg-surface',
        ghost: 'text-primary hover:bg-surface',
      },
      size: {
        md: 'min-h-tap min-w-tap text-base',
        counter: 'min-h-tap-counter min-w-tap-counter text-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
