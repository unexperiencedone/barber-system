import { WifiOff } from 'lucide-react';

export const metadata = { title: 'Offline' };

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
