import { describe, expect, it } from 'vitest';
import { decodePolyline, fetchRoute, routeTone, trafficSpans } from '../src/route';
import { minutes } from '../src/time';

describe('route line', () => {
  it("decodes Google's documented example polyline", () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  it('asks for a traffic-aware two-wheeler route; no key, an error or no route → null', async () => {
    let sent: { url: string; body: unknown; headers: Record<string, string> } | null = null;
    const fetch = async (url: string, init: { body: string; headers: Record<string, string> }) => {
      sent = { url, body: JSON.parse(init.body), headers: init.headers };
      return {
        ok: true,
        json: async () => ({
          routes: [{ duration: '545s', distanceMeters: 3522, polyline: { encodedPolyline: '_p~iF~ps|U' } }],
        }),
      };
    };
    const r = await fetchRoute(
      { apiKey: 'k', fetch: fetch as never },
      { lat: 1, lng: 2 },
      { lat: 3, lng: 4 },
    );
    expect(r).toEqual({
      path: [{ lat: 38.5, lng: -120.2 }],
      minutes: 10,
      usualMinutes: null,
      distanceKm: 3.522,
      via: null,
      traffic: [{ from: 0, to: 0, speed: 'normal' }],
      alternatives: [],
    });
    expect(sent!.body).toMatchObject({
      travelMode: 'TWO_WHEELER',
      routingPreference: 'TRAFFIC_AWARE',
      computeAlternativeRoutes: true,
      extraComputations: ['TRAFFIC_ON_POLYLINE'],
      languageCode: 'en-IN',
    });
    expect(sent!.headers['X-Goog-FieldMask']).toContain('routes.travelAdvisory.speedReadingIntervals');
    expect(sent!.headers['X-Goog-Api-Key']).toBe('k');

    expect(
      await fetchRoute({ apiKey: '', fetch: fetch as never }, { lat: 1, lng: 2 }, { lat: 3, lng: 4 }),
    ).toBeNull();
    const bad = async () => ({ ok: false, json: async () => ({}) });
    expect(
      await fetchRoute({ apiKey: 'k', fetch: bad as never }, { lat: 1, lng: 2 }, { lat: 3, lng: 4 }),
    ).toBeNull();
    const empty = async () => ({ ok: true, json: async () => ({ routes: [] }) });
    expect(
      await fetchRoute({ apiKey: 'k', fetch: empty as never }, { lat: 1, lng: 2 }, { lat: 3, lng: 4 }),
    ).toBeNull();
    const boom = async () => {
      throw new Error('offline');
    };
    expect(
      await fetchRoute({ apiKey: 'k', fetch: boom as never }, { lat: 1, lng: 2 }, { lat: 3, lng: 4 }),
    ).toBeNull();
  });

  it('takes the road that is fastest in live traffic, with its usual time; the others become alternatives', async () => {
    const line = '_p~iF~ps|U';
    const fetch = async () => ({
      ok: true,
      json: async () => ({
        routes: [
          {
            duration: '600s',
            staticDuration: '420s',
            distanceMeters: 2600,
            description: 'Main Rd',
            polyline: { encodedPolyline: line },
          },
          {
            duration: '317s',
            staticDuration: '396s',
            distanceMeters: 2700,
            description: ' Barsaitpur Rd ',
            polyline: { encodedPolyline: line },
          },
          { duration: '481s', distanceMeters: 2988, polyline: { encodedPolyline: line } },
          { duration: '100s', distanceMeters: 100 }, // no line: ignored
        ],
      }),
    });
    const r = await fetchRoute(
      { apiKey: 'k', fetch: fetch as never },
      { lat: 1, lng: 2 },
      { lat: 3, lng: 4 },
    );
    expect(r).toMatchObject({ minutes: 6, usualMinutes: 7, distanceKm: 2.7, via: 'Barsaitpur Rd' });
    expect(r!.alternatives.map((a) => a.minutes)).toEqual([9, 10]);
  });

  it("maps Google's speed readings onto the path (index 0 and NORMAL are omitted in JSON)", () => {
    expect(
      trafficSpans(
        [
          { endPolylinePointIndex: 4, speed: 'NORMAL' },
          { startPolylinePointIndex: 4, endPolylinePointIndex: 7, speed: 'SLOW' },
          { startPolylinePointIndex: 7, endPolylinePointIndex: 9, speed: 'TRAFFIC_JAM' },
        ],
        10,
      ),
    ).toEqual([
      { from: 0, to: 4, speed: 'normal' },
      { from: 4, to: 7, speed: 'slow' },
      { from: 7, to: 9, speed: 'jam' },
    ]);
    expect(trafficSpans(undefined, 5)).toEqual([{ from: 0, to: 4, speed: 'normal' }]);
  });

  it('route tone: here once checked in, late when the road cannot make the chair, soon near the leave time', () => {
    const now = 1_000_000_000;
    const base = {
      status: 'confirmed',
      now,
      leaveAt: now + minutes(20),
      chairAt: now + minutes(30),
      roadMin: 7,
    };
    expect(routeTone(base)).toBe('ok');
    expect(routeTone({ ...base, leaveAt: now + minutes(4) })).toBe('soon');
    expect(routeTone({ ...base, leaveAt: now - minutes(2) })).toBe('soon');
    expect(routeTone({ ...base, roadMin: 31 })).toBe('late');
    expect(routeTone({ ...base, roadMin: null })).toBe('ok');
    expect(routeTone({ ...base, status: 'arrived', roadMin: 99 })).toBe('here');
  });
});
