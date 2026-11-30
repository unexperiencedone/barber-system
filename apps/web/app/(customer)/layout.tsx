import type { ReactNode } from 'react';
import { BottomNav } from '@/components/bottom-nav';

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pb-20">
      {children}
      <BottomNav />
    </div>
  );
}
