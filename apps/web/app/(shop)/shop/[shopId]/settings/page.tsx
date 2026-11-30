import { can } from '@barber/core';
import { NotAllowed } from '@/components/not-allowed';
import { Placeholder } from '@/components/placeholder';
import { currentActor } from '@/lib/access';

export const metadata = { title: 'Shop settings' };

export default async function Page({ params }: { params: Promise<{ shopId: string }> }) {
  const actor = (await currentActor((await params).shopId))!;
  if (!can(actor, 'shop.settings')) return <NotAllowed />;
  return (
    <Placeholder
      title="Shop settings: services, prices, barbers and chairs, opening hours, UPI"
      milestone="Milestone 1"
    />
  );
}
