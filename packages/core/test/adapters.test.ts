import { describe, expect, it, vi } from 'vitest';
import { withParams } from '../src/config';
import { createMemoryHoldStore } from '../src/holds';
import { channels, createMemoryLive, type LiveEvent } from '../src/live';
import {
  cachedTravel,
  createTravel,
  googleRoutesTravel,
  haversineKm,
  straightLineTravel,
  type TravelTimeProvider,
} from '../src/travel';

const kakadeo = { lat: 26.4744, lng: 80.2934 };
const shop = { id: 'style', at: { lat: 26.4834, lng: 80.2934 } }; // ~1.0 km north

describe('live adapter (D1)', () => {
  it('delivers to subscribers of the channel until they unsubscribe', async () => {
    const live = createMemoryLive();
    const got: LiveEvent[] = [];
    const off = live.subscribe(channels.shop('s1'), (e) => got.push(e));
    const e: LiveEvent = { type: 'lanes.changed', shopId: 's1', at: 1 };
    await live.publish(channels.shop('s1'), e);
    await live.publish(channels.booking('b1'), { type: 'booking.changed', bookingId: 'b1', at: 2 });
    off();
    await live.publish(channels.shop('s1'), e);
    expect(got).toEqual([e]);
  });
});

describe('travel (D6)', () => {
  it('haversine ≈ 1 km for 0.009° of latitude', () => {
    expect(haversineKm(kakadeo, shop.at)).toBeCloseTo(1.0, 1);
  });

  it('straight line: distance ÷ 15 km/h, rounded UP to 5 min', async () => {
    const r = await straightLineTravel().estimate(kakadeo, [
      shop,
      { id: 'far', at: { lat: 26.5014, lng: 80.2934 } },
    ]);
    expect(r.get('style')).toMatchObject({ minutes: 5, source: 'straight_line' }); // 1 km → 4 min → 5
    expect(r.get('far')!.minutes).toBe(15); // 3 km → 12 min → 15
  });

  it('Routes API: traffic-aware two-wheeler request; parses duration; falls back per element', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { destinationIndex: 0, duration: '754s', distanceMeters: 1200, condition: 'ROUTE_EXISTS' },
        { destinationIndex: 1, condition: 'ROUTE_NOT_FOUND' },
      ],
    });
    const r = await googleRoutesTravel({ apiKey: 'k', fetch }).estimate(kakadeo, [
      shop,
      { id: 'other', at: shop.at },
    ]);
    expect(r.get('style')).toEqual({ minutes: 13, distanceKm: 1.2, source: 'routes' });
    expect(r.get('other')!.source).toBe('straight_line');
    const [, init] = fetch.mock.calls[0]!;
    expect(JSON.parse(init.body)).toMatchObject({
      travelMode: 'TWO_WHEELER',
      routingPreference: 'TRAFFIC_AWARE',
    });
    expect(init.headers['X-Goog-Api-Key']).toBe('k');
  });

  it('Routes API errors fall back to straight line', async () => {
    const bad = await googleRoutesTravel({
      apiKey: 'k',
      fetch: vi.fn().mockResolvedValue({ ok: false, json: async () => [] }),
    }).estimate(kakadeo, [shop]);
    expect(bad.get('style')!.source).toBe('straight_line');
    const down = await googleRoutesTravel({
      apiKey: 'k',
      fetch: vi.fn().mockRejectedValue(new Error('offline')),
    }).estimate(kakadeo, [shop]);
    expect(down.get('style')!.source).toBe('straight_line');
  });

  it('cache: 10 min per (origin cell, shop and its position), using the injected clock', async () => {
    let now = 0;
    const inner: TravelTimeProvider = { estimate: vi.fn(straightLineTravel().estimate) };
    const cached = cachedTravel(inner, () => now);
    await cached.estimate(kakadeo, [shop]);
    await cached.estimate({ lat: kakadeo.lat + 0.001, lng: kakadeo.lng }, [shop]); // same ~500 m cell
    expect(inner.estimate).toHaveBeenCalledTimes(1);
    now = 10 * 60_000 + 1;
    await cached.estimate(kakadeo, [shop]);
    expect(inner.estimate).toHaveBeenCalledTimes(2);
    await cached.estimate(kakadeo, [{ ...shop, at: { lat: shop.at.lat + 0.01, lng: shop.at.lng } }]); // shop moved
    expect(inner.estimate).toHaveBeenCalledTimes(3);
  });

  it('createTravel: no API key → straight line; with key → cached Routes', async () => {
    expect((await createTravel({ now: () => 0 }).estimate(kakadeo, [shop])).get('style')!.source).toBe(
      'straight_line',
    );
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ destinationIndex: 0, duration: '60s', condition: 'ROUTE_EXISTS' }],
    });
    const t = createTravel({ apiKey: 'k', fetch, now: () => 0, params: withParams() });
    expect((await t.estimate(kakadeo, [shop])).get('style')).toEqual({
      minutes: 1,
      distanceKm: 0,
      source: 'routes',
    });
  });
});

describe('holds (§8)', () => {
  const h = { shopId: 's', barberId: 'raju', slotStart: 1000, customerId: 'c1' };

  it('2-minute hold; another customer is refused until it expires', async () => {
    const store = createMemoryHoldStore();
    expect(await store.acquire(h, 0)).toMatchObject({ expiresAt: 120_000 });
    expect(await store.acquire({ ...h, customerId: 'c2' }, 60_000)).toBeNull();
    expect(await store.acquire({ ...h, customerId: 'c2' }, 120_000)).not.toBeNull();
  });

  it('one active hold per customer; release frees it', async () => {
    const store = createMemoryHoldStore();
    await store.acquire(h, 0);
    await store.acquire({ ...h, slotStart: 2000 }, 0);
    expect((await store.active('s', 0)).map((x) => x.slotStart)).toEqual([2000]);
    await store.release('c1');
    expect(await store.active('s', 0)).toEqual([]);
  });
});

describe('memory hold store lock', () => {
  it('one holder at a time; release frees it', async () => {
    const store = createMemoryHoldStore();
    const release = await store.lock('shop:a', 5000);
    expect(release).not.toBeNull();
    expect(await store.lock('shop:a', 5000)).toBeNull();
    expect(await store.lock('shop:b', 5000)).not.toBeNull();
    await release!();
    expect(await store.lock('shop:a', 5000)).not.toBeNull();
  });
});
