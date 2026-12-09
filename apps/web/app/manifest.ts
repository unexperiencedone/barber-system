import { HOME } from '@/lib/routes';
import { tokens } from '@/lib/tokens';
import type { MetadataRoute } from 'next';
import { settings } from '@/lib/settings';

export default function manifest(): MetadataRoute.Manifest {
  const t = tokens;
  return {
    name: settings.appName,
    short_name: settings.appName,
    description: 'Barber slot booking',
    start_url: HOME, // the installed app opens on the app, not the landing page (M0-Y)
    display: 'standalone',
    orientation: 'portrait',
    theme_color: t.primary,
    background_color: t.bg,
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
