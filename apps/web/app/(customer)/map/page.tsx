import { MapExplorer } from '@/components/map-explorer';
import { ServiceTiles } from '@/components/service-tiles';
import { ViewSwitch } from '@/components/view-switch';
import { copy } from '@/lib/copy';
import { origin as getOrigin } from '@/lib/origin';
import { googleSalons, isTile, mapPins } from '@/lib/data';
import { clock, km, rupees } from '@/lib/format';
import { serverNow } from '@/lib/now';
import { DEFAULT_TILE, SERVICE_TILES } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';
import { page } from '@/lib/seo';

export const metadata = page(
  '/map',
  'Salons on the map',
  'Every barber and salon near you on one map, with the next free chair and the ride time to each.',
);

/** Laptops (M0-T): the switch and service chips float top left, so framing keeps pins below them. */
const FLOAT_INSET = { top: 96, right: 24, bottom: 24, left: 24 };

/**
 * Home's map view (decision M0-O: no Maps tab; Home switches List / Map): service chips, a large live map, the picked
 * salon, and the rest. Pin state from core. Tapping a salon draws its fastest road and opens its card.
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
    href: `/s/${p.slug}?tile=${tile}`,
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
    // phones: a sticky bar over the map page. Laptops (M0-T): the same full-bleed map as Home's list view, without
    // the list panel; the switch and service chips float on it top left, the salon card bottom right
    <main className="mx-auto max-w-md lg:fixed lg:inset-x-0 lg:top-16 lg:bottom-0 lg:max-w-none">
      <h1 className="sr-only">{copy.map.heading}</h1>
      <div className="bar-blur sticky top-0 z-20 space-y-2 px-4 py-2 lg:absolute lg:top-4 lg:left-4 lg:flex lg:max-w-[calc(100%-2rem)] lg:items-center lg:gap-4 lg:space-y-0 lg:rounded-pill lg:bg-surface lg:py-2 lg:pr-2 lg:pl-5 lg:shadow-float">
        <div className="flex items-center justify-between gap-2 lg:shrink-0">
          <span className="font-label text-xs font-bold tracking-wider text-text-muted uppercase">
            {copy.home.fastest}
          </span>
          <span className="lg:order-first lg:mr-2">
            <ViewSwitch view="map" tile={tile} />
          </span>
        </div>
        <div className="lg:min-w-0">
          <ServiceTiles selected={tile} base="/map" />
        </div>
      </div>
      <div className="lg:absolute lg:inset-0 lg:bg-map-land">
        <MapExplorer
          origin={origin}
          shops={[...shops, ...others]}
          label={copy.map.title(label)}
          layout="auto"
          inset={FLOAT_INSET}
          {...(pick ? { initial: pick } : {})}
        />
      </div>
    </main>
  );
}
