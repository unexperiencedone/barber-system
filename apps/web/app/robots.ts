import type { MetadataRoute } from 'next';
import { PRIVATE_PATHS } from '@/lib/seo';
import { settings } from '@/lib/settings';

/** robots.txt (M0-X): crawl the public pages, stay out of personal and staff ones. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: PRIVATE_PATHS }],
    sitemap: `${settings.siteUrl}/sitemap.xml`,
  };
}
