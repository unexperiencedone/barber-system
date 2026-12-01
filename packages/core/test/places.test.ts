import { describe, expect, it } from 'vitest';
import { areaFromAddress, fetchNearbySalons, withoutPartners } from '../src/places';

const at = { lat: 26.476, lng: 80.296 };

describe('Google salons nearby', () => {
  it('asks for barber shops and salons by distance with only cheap fields, and keeps complete places', async () => {
    let sent: { body: Record<string, unknown>; headers: Record<string, string> } | null = null;
    const fetch = async (_url: string, init: { body: string; headers: Record<string, string> }) => {
      sent = { body: JSON.parse(init.body), headers: init.headers };
      return {
        ok: true,
        json: async () => ({
          places: [
            {
              id: 'p1',
              displayName: { text: 'Kings Cut' },
              location: { latitude: 26.477, longitude: 80.297 },
              shortFormattedAddress: 'Kakadeo, Kanpur',
              googleMapsUri: 'https://maps.google.com/?cid=1',
            },
            { id: 'p2', displayName: { text: 'No location' } },
          ],
        }),
      };
    };
    expect(await fetchNearbySalons({ apiKey: 'k', fetch: fetch as never }, at)).toEqual([
      {
        placeId: 'p1',
        name: 'Kings Cut',
        at: { lat: 26.477, lng: 80.297 },
        address: 'Kakadeo, Kanpur',
        mapsUrl: 'https://maps.google.com/?cid=1',
      },
    ]);
    expect(sent!.body).toMatchObject({
      includedTypes: ['barber_shop', 'hair_salon', 'beauty_salon'],
      rankPreference: 'DISTANCE',
      locationRestriction: { circle: { center: { latitude: 26.476, longitude: 80.296 }, radius: 3000 } },
    });
    expect(sent!.headers['X-Goog-Api-Key']).toBe('k');
    expect(sent!.headers['X-Goog-FieldMask']).not.toMatch(/rating|Hours|photos/);
  });

  it('no key, a refusal or a network error → no salons (the tab still works)', async () => {
    expect(await fetchNearbySalons({ apiKey: '', fetch: (async () => ({})) as never }, at)).toEqual([]);
    const denied = async () => ({ ok: false, json: async () => ({}) });
    expect(await fetchNearbySalons({ apiKey: 'k', fetch: denied as never }, at)).toEqual([]);
    const boom = async () => {
      throw new Error('offline');
    };
    expect(await fetchNearbySalons({ apiKey: 'k', fetch: boom as never }, at)).toEqual([]);
  });

  it('drops a Google entry that is one of our partner salons (within 60 m)', () => {
    const g = (placeId: string, lat: number) => ({
      placeId,
      name: placeId,
      at: { lat, lng: 80.296 },
      address: null,
      mapsUrl: null,
    });
    // 0.0004° lat ≈ 44 m, 0.001° ≈ 111 m
    expect(withoutPartners([g('same', 26.4764), g('other', 26.477)], [at]).map((x) => x.placeId)).toEqual([
      'other',
    ]);
  });
});

describe('area name for the location header', () => {
  const part = (long_name: string, ...types: string[]) => ({ long_name, types });
  it('bold area = the sublocality, under it city and state', () => {
    expect(
      areaFromAddress([
        part('117/N/42', 'premise'),
        part('Kakadeo', 'sublocality_level_1', 'sublocality', 'political'),
        part('Kanpur', 'locality', 'political'),
        part('Uttar Pradesh', 'administrative_area_level_1', 'political'),
        part('India', 'country', 'political'),
      ]),
    ).toEqual({ area: 'Kakadeo', detail: 'Kanpur, Uttar Pradesh' });
  });
  it('falls back to the neighbourhood, then the city (without repeating it)', () => {
    expect(areaFromAddress([part('Civil Lines', 'neighborhood'), part('Kanpur', 'locality')])).toEqual({
      area: 'Civil Lines',
      detail: 'Kanpur',
    });
    expect(
      areaFromAddress([part('Kanpur', 'locality'), part('Uttar Pradesh', 'administrative_area_level_1')]),
    ).toEqual({
      area: 'Kanpur',
      detail: 'Uttar Pradesh',
    });
    expect(areaFromAddress([part('India', 'country')])).toBeNull();
  });
});
