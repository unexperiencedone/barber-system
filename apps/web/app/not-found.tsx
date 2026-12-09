import { HOME } from '@/lib/routes';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1 className="text-xl font-bold">Not found</h1>
      <Link href={HOME} className="font-semibold text-primary">
        Go home
      </Link>
    </main>
  );
}
