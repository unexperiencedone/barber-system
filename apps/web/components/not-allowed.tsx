import { Button } from '@barber/ui';
import { Lock } from 'lucide-react';
import Link from 'next/link';

/** Shown when a signed-in person's role doesn't include this screen (privilege list, M0-F). */
export function NotAllowed({ signIn }: { signIn?: string }) {
  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="flex items-center gap-2 text-xl font-bold">
        <Lock aria-hidden className="size-5" /> {signIn ? 'Staff only' : 'Not available for your role'}
      </h1>
      {signIn ? (
        <Button asChild>
          <Link href={`/login?next=${encodeURIComponent(signIn)}`}>Sign in with phone</Link>
        </Button>
      ) : (
        <Link href="/staff" className="font-semibold text-primary">
          Go to your dashboard
        </Link>
      )}
    </main>
  );
}
