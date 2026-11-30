import { can } from '@barber/core';
import { NotAllowed } from '@/components/not-allowed';
import { Placeholder } from '@/components/placeholder';
import { currentActor } from '@/lib/access';

export const metadata = { title: 'Cashbook' };

export default async function Page({ params }: { params: Promise<{ shopId: string }> }) {
  const actor = (await currentActor((await params).shopId))!;
  if (!can(actor, 'cashbook.view')) return <NotAllowed />;
  return <Placeholder title="Cashbook" milestone="Milestone 1" />;
}
