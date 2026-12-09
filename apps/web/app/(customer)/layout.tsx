import type { ReactNode } from 'react';
import { BottomNav } from '@/components/bottom-nav';
import { Intro } from '@/components/intro';
import { TopNav } from '@/components/top-nav';
import { me } from '@/lib/data';
import { origin } from '@/lib/origin';
import { supabaseServer } from '@/lib/supabase/server';

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  const [person, here] = await Promise.all([supabaseServer().then(me), origin()]);
  return (
    <div className="pb-24 lg:pb-0">
      <Intro />
      <TopNav who={person && { photo: person.photo }} location={here} />
      {children}
      <BottomNav />
    </div>
  );
}
