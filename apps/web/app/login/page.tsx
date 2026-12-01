import { SectionLabel } from '@barber/ui';
import { LegalLinks } from '@/components/legal-page';
import { DemoSignIn, GoogleSignIn, PhoneOtpSignIn } from '@/components/sign-in';
import { settings } from '@/lib/settings';

export const metadata = { title: 'Sign in' };

// Staff without a `next` go to their own dashboard (/staff picks it by role).
const safeNext = (n: unknown, fallback: string) =>
  typeof n === 'string' && n.startsWith('/') ? n : fallback;

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; as?: string }>;
}) {
  const { next, as } = await searchParams;
  const to = safeNext(next, as === 'customer' ? '/' : '/staff');
  return (
    <main className="mx-auto max-w-md space-y-6 p-4">
      <h1 className="text-2xl font-bold">Sign in to {settings.appName}</h1>
      {as === 'customer' ? (
        <GoogleSignIn next={to} clientId={settings.googleClientId} />
      ) : (
        <section className="space-y-2">
          <SectionLabel>Shop staff</SectionLabel>
          <PhoneOtpSignIn next={to} />
        </section>
      )}
      {settings.demoLogin && <DemoSignIn next={to} />}
      <LegalLinks />
    </main>
  );
}
