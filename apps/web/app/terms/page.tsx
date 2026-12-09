import { LegalPage } from '@/components/legal-page';
import { copy } from '@/lib/copy';
import { page } from '@/lib/seo';

export const metadata = page('/terms', copy.legal.terms.title, copy.legal.terms.intro);

export default function Terms() {
  return <LegalPage doc={copy.legal.terms} other="privacy" />;
}
