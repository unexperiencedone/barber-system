import { WifiOff } from 'lucide-react';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Offline' }; // never in search (M0-X)

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <WifiOff aria-hidden className="size-10 text-text-muted" />
      <h1 className="text-xl font-bold">You are offline</h1>
      <p className="text-text-muted">
        Live wait times need a connection. They will update as soon as you are back online.
      </p>
    </main>
  );
}
