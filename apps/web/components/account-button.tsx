'use client';
/**
 * Top-right account button on every customer screen: the person's Google profile photo once signed in, a plain
 * person icon otherwise. Pages that already know the photo pass it (no flash); the rest read it from the sign-in
 * session the browser already holds (no network call).
 */
import { cn } from '@barber/ui';
import { User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { copy } from '@/lib/copy';
import { supabaseBrowser } from '@/lib/supabase/browser';

const GOOGLE_PHOTO = /^https:\/\/lh3\.googleusercontent\.com\//; // same rule as lib/data.ts me()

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

export function AccountButton({ photo, size = 36 }: { photo?: string | null; size?: number }) {
  const [found, setFound] = useState<string | null>(null);
  useEffect(() => {
    if (photo !== undefined) return; // the page already told us
    let live = true;
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => {
        const m = data.session?.user.user_metadata as { avatar_url?: string; picture?: string } | undefined;
        const p = m?.avatar_url ?? m?.picture ?? null;
        if (live && p && GOOGLE_PHOTO.test(p)) setFound(p);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [photo]);
  return (
    <Link
      href="/account"
      aria-label={copy.account}
      className="flex size-tap shrink-0 items-center justify-center"
    >
      <Avatar photo={photo ?? found} size={size} />
    </Link>
  );
}
