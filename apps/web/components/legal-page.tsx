import Link from 'next/link';
import { StackBar } from '@/components/kit';
import { copy } from '@/lib/copy';
import { settings } from '@/lib/settings';

type Doc = { title: string; intro: string; sections: readonly { h: string; p: readonly string[] }[] };

/** /privacy and /terms: one readable column, words from copy.legal. Google's sign-in setup links to both. */
export function LegalPage({ doc, other }: { doc: Doc; other: 'privacy' | 'terms' }) {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-16">
      <StackBar back="/account" title={doc.title} right={<span />} />
      <p className="mt-2 text-sm text-text-muted">{copy.legal.updated}</p>
      <p className="mt-4 text-lg leading-relaxed">{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.h} className="mt-8 space-y-3">
          <h2 className="text-lg font-bold">{s.h}</h2>
          {s.p.map((t) => (
            <p key={t} className="leading-relaxed text-text-muted">
              {t}
            </p>
          ))}
        </section>
      ))}
      <p className="mt-10 rounded-card bg-surface-low p-4 text-sm">
        {settings.supportEmail ? copy.legal.contact(settings.supportEmail) : copy.legal.noContact}
      </p>
      <Link href={`/${other}`} className="mt-4 inline-flex min-h-tap items-center font-semibold text-primary">
        {other === 'privacy' ? copy.legal.privacy.title : copy.legal.terms.title}
      </Link>
    </main>
  );
}

/** Small "Privacy · Terms" line for the sign-in and account screens. */
export function LegalLinks() {
  return (
    <p className="flex justify-center gap-4 text-sm text-text-muted">
      <Link href="/privacy" className="inline-flex min-h-tap items-center underline-offset-4 hover:underline">
        {copy.legal.privacyLink}
      </Link>
      <Link href="/terms" className="inline-flex min-h-tap items-center underline-offset-4 hover:underline">
        {copy.legal.termsLink}
      </Link>
    </p>
  );
}
