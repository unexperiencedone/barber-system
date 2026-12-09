import { LegalPage } from '@/components/legal-page';
import { copy } from '@/lib/copy';
import { page } from '@/lib/seo';

export const metadata = page('/privacy', copy.legal.privacy.title, copy.legal.privacy.intro);

export default function Privacy() {
  return <LegalPage doc={copy.legal.privacy} other="terms" />;
}
