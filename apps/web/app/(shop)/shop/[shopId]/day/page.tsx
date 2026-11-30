import { scopeOf } from '@barber/core';
import { NotAllowed } from '@/components/not-allowed';
import { Placeholder } from '@/components/placeholder';
import { currentActor } from '@/lib/access';

export const metadata = { title: 'Duty' };

export default async function Page({ params }: { params: Promise<{ shopId: string }> }) {
  const actor = (await currentActor((await params).shopId))!;
  if (!(scopeOf(actor, 'duty.edit') === 'all')) return <NotAllowed />;
  return <Placeholder title="Duty: everyone's shifts and breaks, close day" milestone="Milestone 1" />;
}
