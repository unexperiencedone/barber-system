/**
 * Search (M0-X): one place for the site's name, canonical links, the private-page rule and Google's structured
 * data (JSON-LD). Public pages (the landing page /, Home /home, Map, salon pages, Privacy, Terms) are indexed with a canonical
 * URL; personal or staff pages never are.
 */
import type { OpenHours, Weekday } from '@barber/core';
import type { Metadata } from 'next';
import { settings } from '@/lib/settings';

const SITE = settings.siteUrl;
const NAME = settings.appName;
export const tagline = 'Book the next free barber chair near you';
export const describe =
  'Book a barber or salon near you and know exactly when to leave. See free chairs, live wait times and real queues, then book in a few taps.';

/** Every page's link-preview base: Next replaces `openGraph` whole per page, so each page spreads this in. */
export const OG = {
  type: 'website',
  siteName: NAME,
  locale: 'en_IN',
  images: [{ url: '/og', width: 1200, height: 630, alt: `${NAME}: ${tagline}` }],
} as const satisfies Metadata['openGraph'];

/** Pages with someone's booking, account or a shop's day on them: never in search results. */
export const PRIVATE: Metadata = { robots: { index: false, follow: false, nocache: true } };

/** Paths that robots.txt keeps crawlers out of (the same pages also carry PRIVATE). */
export const PRIVATE_PATHS = [
  '/b/',
  '/book/',
  '/bookings',
  '/account',
  '/login',
  '/staff',
  '/shop/',
  '/admin',
  '/dev/',
  '/~offline',
];

/** Sample salons (packages/db sample data, ids bbbbbbbb-…) are made up: never indexed, never in the sitemap. */
export const isSample = (shopId: string) => shopId.startsWith('bbbbbbbb-');

/** A public page: its own canonical URL, and the same title and description for Google and link previews. */
export function page(path: string, title: string, description = describe): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG, url: path, title, description },
    twitter: { title, description },
  };
}

const abs = (path: string) => (/^https?:/.test(path) ? path : `${SITE}${path}`);

/** The front page `/`: the site's name (so results read "SalonChalo", not the domain), its owner and the app. */
export const siteLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      name: NAME,
      alternateName: [`${NAME} – ${tagline}`, NAME.replace(/(?<=[a-z])(?=[A-Z])/g, ' ')],
      url: `${SITE}/`,
      inLanguage: 'en-IN',
      publisher: { '@id': `${SITE}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE}/#organization`,
      name: NAME,
      url: `${SITE}/`,
      logo: { '@type': 'ImageObject', url: `${SITE}/icons/512`, width: 512, height: 512 },
      ...(settings.supportEmail && { email: settings.supportEmail }),
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE}/#app`,
      name: NAME,
      url: `${SITE}/`,
      description: describe,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Android, iOS, Windows, macOS, ChromeOS',
      browserRequirements: 'Requires JavaScript',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: { '@id': `${SITE}/#organization` },
    },
  ],
};

const DAYS: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

/** A salon page: schema.org HairSalon (a LocalBusiness), with where it is and when it's open. No ratings: ours
 *  aren't reviews collected on this page, and Google's rules don't allow self-made ones. */
export function salonLd(shop: {
  slug: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  photos: string[];
  openHours: OpenHours;
}) {
  const url = `${SITE}/s/${shop.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    '@id': `${url}#salon`,
    name: shop.name,
    url,
    image: shop.photos.map(abs),
    address: { '@type': 'PostalAddress', streetAddress: shop.address, addressCountry: 'IN' },
    geo: { '@type': 'GeoCoordinates', latitude: shop.lat, longitude: shop.lng },
    openingHoursSpecification: (Object.entries(shop.openHours) as [Weekday, [string, string][]][]).flatMap(
      ([day, spans]) =>
        spans.map(([opens, closes]) => ({
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: `https://schema.org/${DAYS[day]}`,
          opens,
          closes: closes === '24:00' ? '23:59' : closes,
        })),
    ),
    potentialAction: { '@type': 'ReserveAction', target: url, name: 'Book a slot' },
    isPartOf: { '@id': `${SITE}/#website` },
  };
}

/** Structured data as Google reads it; `<` escaped so text can never close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
