import type { ReactNode } from 'react';
import { NotAllowed } from '@/components/not-allowed';
import { StaffNav } from '@/components/staff-nav';
import { currentActor } from '@/lib/access';
import { PRIVATE } from '@/lib/seo';

/** Every shop screen: staff of this shop (or super admin) only. Each page then checks its own privilege. */
/** Staff and admin screens: never in search (M0-X). */
export const metadata = PRIVATE;

export default async function ShopLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ shopId: string }>;
}) {
  const { shopId } = await params;
  const actor = await currentActor(shopId);
  if (!actor) return <NotAllowed signIn={`/shop/${shopId}`} />;
  return (
    <>
      <StaffNav shopId={shopId} actor={actor} />
      <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-24">{children}</div>
    </>
  );
}
