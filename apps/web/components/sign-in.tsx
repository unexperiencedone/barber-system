'use client';
import { Button } from '@barber/ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { GoogleButton } from '@/components/google-button';
import { copy } from '@/lib/copy';
import { supabaseBrowser } from '@/lib/supabase/browser';

const input = 'min-h-tap w-full rounded-md border bg-bg px-3 text-base';

/**
 * Customers: Google, asked only when they book (D3). Browsing never needs an account.
 * Our own Google button when a client id is set (Google then names SalonChalo, not Supabase); otherwise, or if
 * Google's script can't load, the redirect through Supabase.
 */
export function GoogleSignIn({ next, clientId }: { next: string; clientId: string }) {
  const finish = useFinish(next);
  const redirect = () =>
    supabaseBrowser().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
  const fallback = (
    <Button variant="primary" className="w-full" onClick={redirect}>
      {copy.continueGoogle}
    </Button>
  );
  return clientId ? <GoogleButton clientId={clientId} onSignedIn={finish} fallback={fallback} /> : fallback;
}

function useFinish(next: string) {
  const router = useRouter();
  return () => {
    router.push(next);
    router.refresh();
  };
}

/** Staff: phone number + SMS code (D3). Locally the test numbers in config.jsonc accept 123456. */
export function PhoneOtpSignIn({ next }: { next: string }) {
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finish = useFinish(next);
  const auth = supabaseBrowser().auth;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = sent
      ? await auth.verifyOtp({ phone, token: String(form.get('code')), type: 'sms' })
      : await auth.signInWithOtp({ phone });
    setError(res.error?.message ?? null);
    if (res.error) return;
    if (sent) finish();
    else setSent(true);
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <label className="block text-sm font-semibold">
        Phone number
        <input
          className={input}
          type="tel"
          inputMode="tel"
          placeholder="+91 90000 00001"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          readOnly={sent}
          required
        />
      </label>
      {sent && (
        <label className="block text-sm font-semibold">
          SMS code
          <input className={input} name="code" inputMode="numeric" autoComplete="one-time-code" required />
        </label>
      )}
      {error && (
        <p className="text-sm text-late" role="alert">
          {error}
        </p>
      )}
      <Button className="w-full">{sent ? 'Verify code' : 'Send code'}</Button>
    </form>
  );
}

/** Development only: seeded users with a known password, so every screen can be tried without Google or SMS. */
export function DemoSignIn({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const finish = useFinish(next);
  const signIn = async (email: string) => {
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email, password: 'demo-password' });
    setError(error?.message ?? null);
    if (!error) finish();
  };
  return (
    <div className="space-y-2 rounded-card border border-dashed p-3">
      <p className="text-sm font-semibold text-text-muted">Dev demo sign-in</p>
      <div className="grid grid-cols-2 gap-2">
        {['customer', 'owner', 'manager', 'raju', 'admin'].map((who) => (
          <Button key={who} variant="secondary" onClick={() => signIn(`${who}@demo.local`)}>
            {who}
          </Button>
        ))}
      </div>
      {error && (
        <p className="text-sm text-late" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function SignOut() {
  const finish = useFinish('/');
  return (
    <Button variant="secondary" onClick={() => supabaseBrowser().auth.signOut().then(finish)}>
      Sign out
    </Button>
  );
}
