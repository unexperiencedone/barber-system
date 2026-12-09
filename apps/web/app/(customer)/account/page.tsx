import Link from 'next/link';
import { Avatar } from '@/components/account-button';
import { InstallRow } from '@/components/install-button';
import { Label } from '@/components/kit';
import { LegalLinks } from '@/components/legal-page';
import { SignOut } from '@/components/sign-in';
import { copy } from '@/lib/copy';
import { me } from '@/lib/data';
import { loginHref } from '@/lib/login';
import { settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Account' }; // never in search (M0-X)

/** Settings for the undecided choices (kickoff brief): shown read-only until Milestone 1 makes them editable. */
const ROWS = [
  ['App name', settings.appName],
  ['Language', { en: 'English', hinglish: 'Hinglish', hi: 'हिन्दी' }[settings.language]],
  ['Dark mode', settings.theme === 'dark' ? 'On' : settings.theme === 'system' ? 'System' : 'Off'],
  ['Haptics', settings.haptics ? 'On' : 'Off'],
  ['Chimes', settings.chimes ? 'On' : 'Off'],
];

export default async function Account() {
  const person = await me(await supabaseServer());
  return (
    <main className="mx-auto max-w-md space-y-4 p-4 lg:max-w-xl lg:py-8">
      <h1 className="text-2xl font-extrabold">Account</h1>
      <section className="flex items-center justify-between gap-3 rounded-card bg-surface p-4 shadow-card">
        <span className="flex min-w-0 items-center gap-3">
          <Avatar photo={person?.photo} size={48} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">
              {person ? person.name || person.email : 'Not signed in'}
            </span>
            {person?.name && <span className="block truncate text-sm text-text-muted">{person.email}</span>}
          </span>
        </span>
        {person ? (
          <SignOut />
        ) : (
          <span className="flex shrink-0 items-center gap-3">
            <Link href={loginHref('login', '/account')} className="font-semibold text-primary">
              {copy.auth.logIn}
            </Link>
            <Link href={loginHref('signup', '/account')} className="font-semibold text-primary">
              {copy.auth.signUp}
            </Link>
          </span>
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
      <InstallRow />
      <p className="text-sm text-text-muted">
        Shop staff?{' '}
        <Link href={person ? '/staff' : '/login'} className="font-semibold text-primary">
          {person ? 'Open your dashboard' : 'Sign in with phone'}
        </Link>
      </p>
      <LegalLinks />
    </main>
  );
}
