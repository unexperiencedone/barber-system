import { HOME } from '@/lib/routes';
import { SectionLabel } from '@barber/ui';
import Link from 'next/link';
import { LegalLinks } from '@/components/legal-page';
import { DemoSignIn, GoogleSignIn, PhoneOtpSignIn } from '@/components/sign-in';
import { copy } from '@/lib/copy';
import { loginHref } from '@/lib/login';
import { settings } from '@/lib/settings';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Sign in' }; // never in search (M0-X)

// Staff without a `next` go to their own dashboard (/staff picks it by role).
const safeNext = (n: unknown, fallback: string) =>
  typeof n === 'string' && n.startsWith('/') ? n : fallback;

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; as?: string; mode?: string }>;
}) {
  const { next, as, mode } = await searchParams;
  const customer = as === 'customer';
  const to = safeNext(next, customer ? HOME : '/staff');
  const signUp = customer && mode === 'signup'; // Google makes the account on first use: same button, other words
  return (
    <main className="mx-auto max-w-md space-y-6 p-4">
      {customer ? (
        <>
          <header className="space-y-1">
            <h1 className="text-2xl font-bold">
              {signUp ? copy.auth.signUpTitle(settings.appName) : copy.auth.logInTitle(settings.appName)}
            </h1>
            <p className="text-sm text-text-muted">{copy.auth.googleNote}</p>
          </header>
          <GoogleSignIn next={to} clientId={settings.googleClientId} />
          <p className="text-sm text-text-muted">
            {signUp ? copy.auth.haveAccount : copy.auth.newHere}{' '}
            <Link href={loginHref(signUp ? 'login' : 'signup', to)} className="font-semibold text-primary">
              {signUp ? copy.auth.logIn : copy.auth.signUp}
            </Link>
          </p>
        </>
      ) : (
        <section className="space-y-2">
          <h1 className="text-2xl font-bold">Sign in to {settings.appName}</h1>
          <SectionLabel>Shop staff</SectionLabel>
          <PhoneOtpSignIn next={to} />
        </section>
      )}
      {settings.demoLogin && <DemoSignIn next={to} />}
      <LegalLinks />
    </main>
  );
}
