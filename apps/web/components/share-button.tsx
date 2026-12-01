'use client';
/** Share a salon link (phone share sheet; falls back to copying the link). */
import { Check, Share } from 'lucide-react';
import { useState } from 'react';

export function ShareButton({ title, path, className }: { title: string; path: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, location.origin).href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // the person closed the share sheet: nothing to do
    }
  };
  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? 'Link copied' : `Share ${title}`}
      className={className}
    >
      {copied ? <Check aria-hidden className="size-5" /> : <Share aria-hidden className="size-5" />}
    </button>
  );
}
