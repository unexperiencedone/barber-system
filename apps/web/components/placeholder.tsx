import { Construction } from 'lucide-react';
import type { ReactNode } from 'react';

/** Route skeleton: the page exists and links work; its screen lands in the milestone named. */
export function Placeholder({
  title,
  milestone,
  children,
}: {
  title: string;
  milestone: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="flex items-center gap-2 text-text-muted">
        <Construction aria-hidden className="size-5" /> Coming in {milestone}.
      </p>
      {children}
    </main>
  );
}
