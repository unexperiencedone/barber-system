import { MapExplorer } from '@/components/map-explorer';
import { ServiceTiles } from '@/components/service-tiles';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import { googleSalons, isTile, mapPins } from '@/lib/data';
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { DEFAULT_TILE, SERVICE_TILES } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Map' };

/**
 * C1b Maps tab (Stitch layout): service chips, a large live map, the picked salon, and the rest. Pin state from core.
 * Salons Google lists but that aren't on SalonChalo come after ours, as grey "not on SalonChalo yet" pins.
 */
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tile?: string; pick?: string }>;
}) {
  const { q, tile: asked, pick } = await searchParams;
  const tile = isTile(asked) ? asked : DEFAULT_TILE;
  const label = SERVICE_TILES.find((t) => t.key === tile)!.label;
  const origin = await getOrigin();
  const pins = (await mapPins(await supabaseServer(), origin, serverNow(), tile))
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity) || a.distance_km - b.distance_km);
  const shops = pins.map((p, i) => ({
    id: p.id,
    name: p.name,
    at: { lat: p.lat, lng: p.lng },
    time: p.next === null ? copy.map.noSlotToday : clock(p.next, p.timezone),
    href: `/book/${p.id}?tile=${tile}`,
    tone: i === 0 && p.pin !== 'none' ? ('best' as const) : p.pin,
    distance: km(p.distance_km),
    rating: p.rating,
    photos: p.photos,
    price: p.pricePaise === null ? null : `${label} ${rupees(p.pricePaise)}`,
    external: null,
    address: null,
  }));
  // salons Google knows that aren't on SalonChalo yet: shown after ours, directions only
  const others = (
    await googleSalons(
      origin,
      pins.map((p) => ({ lat: p.lat, lng: p.lng })),
    )
  )
    .filter((g) => !q || g.name.toLowerCase().includes(q.toLowerCase()))
    .map((g) => ({
      id: `g:${g.placeId}`,
      name: g.name,
      at: g.at,
      time: copy.map.notOnApp,
      href: g.mapsUrl ?? '#',
      tone: 'google' as const,
      distance: km(g.distanceKm),
      rating: null,
      photos: [],
      price: null,
      external: g.mapsUrl,
      address: g.address,
    }));
  return (
    <main className="mx-auto max-w-md">
      <h1 className="sr-only">{copy.nav.maps}</h1>
      <div className="bar-blur sticky top-0 z-20 px-4 py-2">
        <ServiceTiles selected={tile} base="/map" />
      </div>
      <MapExplorer
        origin={origin}
        shops={[...shops, ...others]}
        label={copy.map.title(label)}
        {...(pick ? { initial: pick } : {})}
      />
    </main>
  );
}
