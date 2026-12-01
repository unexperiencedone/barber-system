import { LegalPage } from '@/components/legal-page';
import { copy } from '@/lib/copy';

export const metadata = { title: copy.legal.terms.title };

export default function Terms() {
  return <LegalPage doc={copy.legal.terms} other="privacy" />;
}
