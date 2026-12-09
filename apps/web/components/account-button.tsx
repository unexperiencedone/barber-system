'use client';
/**
 * Top-right account spot on every customer screen (M0-S): the person's Google profile photo once signed in,
 * "Log in" + "Sign up" when nobody is. Pages that already know who it is pass `who` (no flash); the rest read the
 * sign-in session the browser already holds (no network call) and follow sign-in / sign-out as it happens.
 */
import { cn } from '@barber/ui';
import { User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { copy } from '@/lib/copy';
import { loginHref } from '@/lib/login';
import { supabaseBrowser } from '@/lib/supabase/browser';

const GOOGLE_PHOTO = /^https:\/\/lh3\.googleusercontent\.com\//; // same rule as lib/data.ts me()

/** Signed in (with a photo or not), or null = nobody signed in. */
export type Who = { photo: string | null } | null;

/** The photo in a ring, or the person icon. */
export function Avatar({
  photo,
  size = 36,
  className,
}: {
  photo?: string | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-pill bg-board text-on-board ring-2 ring-board-accent',
        className,
      )}
    >
      {photo ? (
        <Image src={photo} alt="" width={size} height={size} className="size-full object-cover" />
      ) : (
        <User aria-hidden className="size-1/2" />
      )}
    </span>
  );
}

type Session = { user: { user_metadata: Record<string, unknown> } } | null;
const whoOf = (s: Session): Who => {
  if (!s) return null;
  const m = s.user.user_metadata as { avatar_url?: string; picture?: string };
  const p = m.avatar_url ?? m.picture ?? null;
  return { photo: p && GOOGLE_PHOTO.test(p) ? p : null };
};

/** `compact` (stack screens on phones): only "Log in" when signed out, to leave room for the title. */
export function AccountButton({
  who,
  size = 36,
  compact = false,
}: {
  who?: Who;
  size?: number;
  compact?: boolean;
}) {
  const path = usePathname();
  const [found, setFound] = useState<Who | undefined>(undefined);
  useEffect(() => {
    if (who !== undefined) return; // the page already told us
    const auth = supabaseBrowser().auth;
    let live = true;
    auth
      .getSession()
      .then(({ data }) => live && setFound(whoOf(data.session)))
      .catch(() => live && setFound(null));
    const { data } = auth.onAuthStateChange((_e, s) => live && setFound(whoOf(s)));
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, [who]);

  const known = who !== undefined ? who : found;
  if (known === undefined) return <span aria-hidden className="size-tap shrink-0" />; // reading the session
  if (known === null)
    return (
      <span className="flex shrink-0 items-center gap-1">
        <Link
          href={loginHref('login', path)}
          className={cn(
            'flex min-h-10 items-center rounded-pill px-3 text-sm font-bold transition-colors',
            compact ? 'bg-surface-high' : 'hover:bg-surface-low',
          )}
        >
          {copy.auth.logIn}
        </Link>
        {!compact && (
          <Link
            href={loginHref('signup', path)}
            className="flex min-h-10 items-center rounded-pill bg-primary px-4 text-sm font-bold text-on-primary shadow-glow transition-transform active:scale-[0.97]"
          >
            {copy.auth.signUp}
          </Link>
        )}
      </span>
    );
  return (
    <Link
      href="/account"
      aria-label={copy.account}
      className="flex size-tap shrink-0 items-center justify-center"
    >
      <Avatar photo={known.photo} size={size} />
    </Link>
  );
}
