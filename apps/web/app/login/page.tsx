import { SectionLabel } from '@barber/ui';
import { DemoSignIn, GoogleSignIn, PhoneOtpSignIn } from '@/components/sign-in';
import { settings } from '@/lib/settings';

export const metadata = { title: 'Sign in' };

const safeNext = (n: unknown) => (typeof n === 'string' && n.startsWith('/') ? n : '/');

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; as?: string }>;
}) {
  const { next, as } = await searchParams;
  const to = safeNext(next);
  return (
    <main className="mx-auto max-w-md space-y-6 p-4">
      <h1 className="text-2xl font-bold">Sign in to {settings.appName}</h1>
      {as === 'customer' ? (
        <GoogleSignIn next={to} />
      ) : (
        <section className="space-y-2">
          <SectionLabel>Shop staff</SectionLabel>
          <PhoneOtpSignIn next={to} />
        </section>
      )}
      {settings.demoLogin && <DemoSignIn next={to} />}
    </main>
  );
}
