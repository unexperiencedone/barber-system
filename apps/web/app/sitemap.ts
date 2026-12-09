import type { MetadataRoute } from 'next';
import { isSample } from '@/lib/seo';
import { settings } from '@/lib/settings';
import { supabaseServer } from '@/lib/supabase/server';

export const revalidate = 3600; // new salons show up within the hour

/** sitemap.xml (M0-X): the public pages, then every live salon's page (sample salons left out). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const at = (path: string) => `${settings.siteUrl}${path}`;
  const { data } = await (
    await supabaseServer()
  )
    .from('shops')
    .select('id, slug, created_at')
    .eq('is_active', true);
  const salons = (data ?? []).filter((s) => !isSample(s.id));
  return [
    { url: at('/'), changeFrequency: 'weekly', priority: 1 },
    { url: at('/home'), changeFrequency: 'hourly', priority: 0.9 },
    { url: at('/map'), changeFrequency: 'hourly', priority: 0.7 },
    ...salons.map((s) => ({
      url: at(`/s/${s.slug}`),
      lastModified: new Date(s.created_at),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    { url: at('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
    { url: at('/terms'), changeFrequency: 'yearly', priority: 0.2 },
  ];
}
