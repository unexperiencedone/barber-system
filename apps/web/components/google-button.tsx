'use client';
/**
 * Our own "Continue with Google" (Google Identity Services, decided 1 Dec 2026). Google's popup then names
 * SalonChalo and our web address instead of the Supabase project's address, and the customer never leaves the page:
 * Google hands back a signed ID token, which Supabase checks (`signInWithIdToken`) and turns into a session.
 * The nonce ties that token to this one tap: Google gets its SHA-256, Supabase gets the raw value.
 * If Google's script can't load or won't draw the button, `fallback` (the old redirect sign-in) shows instead.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { copy } from '@/lib/copy';
import { supabaseBrowser } from '@/lib/supabase/browser';

type Gis = {
  initialize(o: {
    client_id: string;
    callback: (r: { credential: string }) => void;
    nonce: string;
    ux_mode: 'popup';
    context: 'signin';
    itp_support: boolean;
    use_fedcm_for_button: boolean;
  }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
};

const SCRIPT = 'https://accounts.google.com/gsi/client';
const DRAW_WAIT_MS = 6000; // generous for slow phones; the fallback still signs people in
let loading: Promise<Gis> | null = null;

function loadGis(): Promise<Gis> {
  const ready = () => (window as unknown as { google?: { accounts?: { id?: Gis } } }).google?.accounts?.id;
  loading ??= new Promise<Gis>((resolve, reject) => {
    if (ready()) return resolve(ready()!);
    const s = Object.assign(document.createElement('script'), { src: SCRIPT, async: true });
    s.onload = () => (ready() ? resolve(ready()!) : reject(new Error('gis')));
    s.onerror = () => {
      loading = null; // allow a retry on the next visit
      s.remove();
      reject(new Error('gis'));
    };
    document.head.append(s);
  });
  return loading;
}

/** Raw nonce for Supabase, SHA-256 hex of it for Google. */
async function makeNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { raw, hex };
}

export function GoogleButton({
  clientId,
  onSignedIn,
  fallback,
}: {
  clientId: string;
  onSignedIn: () => void;
  fallback: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onSignedIn); // the parent's callback changes every render; don't redraw Google's button for it
  useEffect(() => {
    done.current = onSignedIn;
  });
  const [state, setState] = useState<'loading' | 'ready' | 'busy' | 'failed'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [gis, nonce] = await Promise.all([loadGis(), makeNonce()]);
        if (!live || !box.current) return;
        gis.initialize({
          client_id: clientId,
          nonce: nonce.hex,
          ux_mode: 'popup',
          context: 'signin',
          itp_support: true,
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            setState('busy');
            setError(null);
            const { error } = await supabaseBrowser().auth.signInWithIdToken({
              provider: 'google',
              token: credential,
              nonce: nonce.raw,
            });
            if (!error) return done.current();
            setError(copy.googleFailed);
            setState('ready');
          },
        });
        gis.renderButton(box.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'center',
          width: Math.min(400, box.current.offsetWidth || 320), // Google's limit is 400 px
        });
        setState('ready');
        // Google draws nothing (a 0-px frame) when this web address isn't allowed for the client id: use the fallback
        await new Promise((r) => setTimeout(r, DRAW_WAIT_MS));
        if (live && !box.current?.querySelector('iframe')?.offsetHeight) setState('failed');
      } catch {
        if (live) setState('failed');
      }
    })();
    return () => {
      live = false;
    };
  }, [clientId]);

  if (state === 'failed') return fallback;
  return (
    <div className="space-y-2">
      <div
        ref={box}
        aria-busy={state !== 'ready'}
        className="flex min-h-tap w-full items-center justify-center data-[busy=true]:opacity-50"
        data-busy={state === 'busy'}
      />
      {state === 'busy' && (
        <p role="status" className="text-center text-sm text-text-muted">
          {copy.signingIn}
        </p>
      )}
      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-late">
          {error}
        </p>
      )}
    </div>
  );
}
