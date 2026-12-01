import { User } from 'lucide-react';
import Link from 'next/link';
import { Label } from '@/components/kit';
import { SignOut } from '@/components/sign-in';
import { settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Account' };

/** Settings for the undecided choices (kickoff brief): shown read-only until Milestone 1 makes them editable. */
const ROWS = [
  ['App name', settings.appName],
  ['Language', { en: 'English', hinglish: 'Hinglish', hi: 'हिन्दी' }[settings.language]],
  ['Dark mode', settings.theme === 'dark' ? 'On' : settings.theme === 'system' ? 'System' : 'Off'],
  ['Haptics', settings.haptics ? 'On' : 'Off'],
  ['Chimes', settings.chimes ? 'On' : 'Off'],
];

export default async function Account() {
  const { data } = await (await supabaseServer()).auth.getUser();
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-2xl font-extrabold">Account</h1>
      <section className="flex items-center justify-between gap-3 rounded-card bg-surface p-4 shadow-card">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-board text-on-board ring-2 ring-board-accent">
            <User aria-hidden className="size-5" />
          </span>
          <span className="truncate font-semibold">
            {data.user ? (data.user.email ?? data.user.phone) : 'Not signed in'}
          </span>
        </span>
        {data.user ? (
          <SignOut />
        ) : (
          <Link href="/login?as=customer" className="font-semibold text-primary">
            Sign in
          </Link>
        )}
      </section>
      <section className="space-y-2">
        <Label className="px-1">Settings</Label>
        <dl className="divide-y divide-border overflow-hidden rounded-card bg-surface-low">
          {ROWS.map(([k, v]) => (
            <div key={k} className="flex min-h-tap items-center justify-between px-4">
              <dt>{k}</dt>
              <dd className="text-text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="text-sm text-text-muted">
        Shop staff?{' '}
        <Link href={data.user ? '/staff' : '/login'} className="font-semibold text-primary">
          {data.user ? 'Open your dashboard' : 'Sign in with phone'}
        </Link>
      </p>
    </main>
  );
}
