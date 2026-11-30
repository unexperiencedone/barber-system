import { Card, SectionLabel } from '@barber/ui';
import Link from 'next/link';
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
      <h1 className="text-2xl font-bold">Account</h1>
      <Card className="flex items-center justify-between">
        <span>{data.user ? (data.user.email ?? data.user.phone) : 'Not signed in'}</span>
        {data.user ? (
          <SignOut />
        ) : (
          <Link href="/login?as=customer" className="font-semibold text-primary">
            Sign in
          </Link>
        )}
      </Card>
      <section className="space-y-2">
        <SectionLabel>Settings</SectionLabel>
        <dl className="divide-y rounded-card border">
          {ROWS.map(([k, v]) => (
            <div key={k} className="flex min-h-tap items-center justify-between px-3">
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
