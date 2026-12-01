import { haversineKm, type LatLng, type TrackerView } from '@barber/core';
import type { ShopInfo } from '@barber/db';
import { cn } from '@barber/ui';
import { ChevronRight, Info, Navigation, Scissors, UserCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Pill, PulseDot, directionsUrl } from '@/components/kit';
import { RouteMap } from '@/components/route-map';
import { copy } from '@/lib/copy';
import { clock, km } from '@/lib/format';

const MAX_AHEAD_TILES = 3;

/**
 * The live booking card (Stitch "Electric Mint & Jade" hero): status, how many are ahead, when to leave, the line as
 * anonymous tiles, a message from the delay ladder (M0-Q2), the route, and the token. Every number comes from core.
 * `home` adds Navigate / I'm here and a Track link; the tracker page shows its own actions.
 */
export function LiveCard({
  view: v,
  info,
  origin,
  variant,
}: {
  view: TrackerView;
  info: ShopInfo;
  origin: LatLng;
  variant: 'home' | 'tracker';
}) {
  const tz = info.timezone;
  const shop = { lat: info.lat, lng: info.lng };
  const status = v.booking.status;
  const message =
    status === 'in_service'
      ? copy.live.inChairNow
      : status === 'arrived'
        ? copy.live.arrived
        : v.action === 'choose'
          ? copy.live.choose(v.delayMin)
          : v.action === 'leave_later'
            ? copy.live.leaveLater(v.delayMin)
            : copy.live.calm;
  const { ahead, inChair } = v.queue;
  const shown = Math.min(ahead, MAX_AHEAD_TILES);

  return (
    <section className="space-y-3 rounded-hero bg-mint p-4" aria-label={`${copy.live.at} ${info.name}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold">
          <PulseDot />
          {copy.live.at}{' '}
          <span className="underline decoration-primary/40 decoration-2 underline-offset-2">{info.name}</span>
        </p>
        {v.delayMin === 0 ? (
          <Pill tone="ok">
            <span aria-hidden className="size-1.5 rounded-pill bg-ok" /> {copy.live.onTime}
          </Pill>
        ) : (
          <Pill tone={v.action === 'choose' ? 'late' : 'warn'}>{copy.live.late(v.delayMin)}</Pill>
        )}
      </div>

      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1.5">
          <span className="text-5xl leading-none font-extrabold tracking-tight tabular-nums">{ahead}</span>
          <span className="text-xs leading-tight font-bold text-text-muted uppercase">
            {copy.live.ahead}
            <br />
            <span className="font-medium lowercase">{copy.live.ofYou}</span>
          </span>
        </p>
        {v.leaveAt !== null && status === 'confirmed' && (
          <div className="text-right">
            <p className="text-xs font-medium text-text-muted">{copy.live.leaveAt}</p>
            <p className="text-3xl leading-none font-extrabold tracking-tight tabular-nums">
              {clock(v.leaveAt, tz)}
            </p>
            {v.booking.travelMin !== null && (
              <span className="mt-1 inline-block rounded-sm bg-ok-bg px-1.5 py-0.5 text-[11px] font-semibold text-ok">
                {copy.live.byRoad(v.booking.travelMin)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* the line, anonymous: nobody else's name or code ever reaches the customer (privacy rule) */}
      <ol className="glass flex items-stretch gap-1.5 rounded-card p-2.5" aria-label={copy.live.line(ahead)}>
        {inChair > 0 && (
          <Tile className="relative overflow-hidden bg-board text-on-board">
            <Scissors aria-hidden className="size-4 text-board-accent" />
            <span className="font-label text-[10px] font-bold tracking-wide text-board-accent uppercase">
              {copy.live.chair}
            </span>
          </Tile>
        )}
        {Array.from({ length: shown }, (_, i) => (
          <Tile key={i} className="bg-surface-high text-text-muted">
            <UserRound aria-hidden className="size-4" />
            {i === shown - 1 && ahead > shown && (
              <span className="text-[10px] font-bold">+{ahead - shown}</span>
            )}
          </Tile>
        ))}
        <Tile className="flex-[1.3] bg-live font-bold text-on-live shadow-glow ring-2 ring-primary/40 ring-offset-1">
          <span className="text-xs font-black tracking-tight uppercase">{copy.live.you}</span>
          <span className="font-label text-[10px] font-bold">#{v.booking.code}</span>
        </Tile>
        {[0, 1].map((i) => (
          <Tile
            key={`f${i}`}
            className="border border-dashed border-text-muted/30 bg-surface/50 text-text-muted/60"
          >
            <span className="text-xs font-bold">··</span>
          </Tile>
        ))}
      </ol>

      <div className="glass flex items-start gap-2 rounded-card p-3" role="status">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-ok-bg text-ok">
          {status === 'arrived' ? (
            <UserCheck aria-hidden className="size-4" />
          ) : (
            <Info aria-hidden className="size-4" />
          )}
        </span>
        <p className="text-sm leading-snug font-medium">{message}</p>
      </div>

      <div className="glass space-y-2 rounded-card p-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1.5 text-xs font-bold">
            <span aria-hidden className="size-2 rounded-pill bg-primary" /> {copy.live.route}
          </span>
          <span className="rounded-pill bg-ok-bg px-2 py-0.5 text-[11px] font-extrabold text-ok tabular-nums">
            {km(haversineKm(origin, shop))}
            {v.booking.travelMin !== null && ` • ${v.booking.travelMin} min`}
          </span>
        </div>
        <RouteMap from={origin} to={shop} shopName={info.name} />
      </div>

      {variant === 'home' && (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={directionsUrl(shop)}
            target="_blank"
            rel="noreferrer"
            className="glass flex min-h-tap items-center justify-center gap-1.5 rounded-md text-sm font-bold active:scale-95"
          >
            <Navigation aria-hidden className="size-4 text-primary" /> {copy.live.navigate}
          </a>
          <Link
            href={`/b/${v.booking.id}`}
            className="flex min-h-tap items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-bold text-on-primary shadow-glow active:scale-95"
          >
            {copy.imHere}
          </Link>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-ok-edge pt-2 text-xs">
        <span className="flex items-center gap-1.5 text-text-muted">
          <span className="font-bold">{copy.live.token}</span>
          <span className="rounded-sm bg-ok-bg px-1.5 py-0.5 font-extrabold text-text">{v.booking.code}</span>
          <span aria-hidden>•</span>
          <span className="font-semibold">
            {copy.live.chairEst}:{' '}
            <strong className="text-text tabular-nums">{clock(v.effectiveStart, tz)}</strong>
          </span>
        </span>
        {variant === 'home' && (
          <Link
            href={`/b/${v.booking.id}`}
            className="flex min-h-tap items-center gap-0.5 rounded-pill px-2 font-bold text-ok"
          >
            {copy.live.track} <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </section>
  );
}

function Tile({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <li
      className={cn(
        'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-2',
        className,
      )}
    >
      {children}
    </li>
  );
}
