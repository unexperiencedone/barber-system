import { Star } from 'lucide-react';
import Link from 'next/link';
import { ShopPhoto } from '@/components/shop-photo';
import { copy } from '@/lib/copy';

export type FreeSoonShop = {
  id: string;
  name: string;
  photos: readonly string[];
  rating: number | null;
  meta: string; // "756 m · ₹230"
  freeAt: string; // "4:20 PM"
  href: string;
};

/** "Free soon for …": swipeable salon cards (Stitch Home), ranked by travel with traffic + wait. */
export function FreeSoon({ title, shops }: { title: string; shops: FreeSoonShop[] }) {
  if (shops.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="free-soon">
      <div className="flex items-end justify-between px-1">
        <div>
          <h2 id="free-soon" className="text-base font-bold">
            {title}
          </h2>
          <p className="text-xs font-medium text-text-muted">{copy.freeSoon.hint}</p>
        </div>
        <span className="font-label text-xs font-bold text-text-muted tabular-nums">{shops.length}</span>
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
        {shops.map((s) => (
          <li
            key={s.id}
            className="flex w-60 shrink-0 snap-center flex-col justify-between rounded-card bg-surface p-3 shadow-card"
          >
            <div>
              <div className="relative mb-2.5">
                <ShopPhoto photos={s.photos} alt={s.name} sizes="240px" className="h-28 w-full" />
                {s.rating !== null && (
                  <span className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-board/85 px-1.5 py-0.5 text-[11px] font-bold text-on-board">
                    <Star aria-hidden className="size-3 fill-board-accent text-board-accent" /> {s.rating}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold">{s.name}</h3>
              <p className="text-xs font-medium text-text-muted">{s.meta}</p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
              <span>
                <span className="block font-label text-[10px] font-semibold tracking-tight text-text-muted uppercase">
                  {copy.freeSoon.slot}
                </span>
                <span className="text-sm font-bold text-ok tabular-nums">{copy.map.freeAt(s.freeAt)}</span>
              </span>
              <Link
                href={s.href}
                className="flex min-h-tap items-center rounded-md bg-primary px-4 text-sm font-extrabold text-on-primary shadow-glow active:scale-95"
              >
                {copy.book}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
