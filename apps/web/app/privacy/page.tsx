import { LegalPage } from '@/components/legal-page';
import { copy } from '@/lib/copy';

export const metadata = { title: copy.legal.privacy.title };

export default function Privacy() {
  return <LegalPage doc={copy.legal.privacy} other="terms" />;
}
