import { SerwistProvider } from '@serwist/turbopack/react';
import { tokens } from '@/lib/tokens';
import type { Metadata, Viewport } from 'next';
import { Hind, Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
import { INSTALL_CATCHER } from '@/lib/install';
import { INTRO_BEFORE_PAINT } from '@/lib/intro';
import { OG, describe, tagline } from '@/lib/seo';
import { settings } from '@/lib/settings';
import './globals.css';

// Self-hosted at build time by next/font; tokens.css reads these variables (--font-sans, --font-display, --font-label).
const jakarta = Plus_Jakarta_Sans({
  weight: ['400', '500', '600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-jakarta',
});
const grotesk = Space_Grotesk({
  weight: ['500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-grotesk',
});
const hind = Hind({ weight: ['400', '600', '700'], subsets: ['devanagari'], variable: '--font-hind' }); // हिन्दी glyphs

// Every page: the site's name and look in search results and link previews (M0-X). Pages add their own canonical.
export const metadata: Metadata = {
  metadataBase: new URL(settings.siteUrl),
  applicationName: settings.appName,
  title: { default: `${settings.appName} · ${tagline}`, template: `%s · ${settings.appName}` },
  description: describe,
  openGraph: OG,
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 } },
  ...(settings.googleVerification && { verification: { google: settings.googleVerification } }),
  appleWebApp: { capable: true, title: settings.appName, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: { icon: '/icons/64', apple: '/icons/180' },
};

// Browser chrome colour comes from tokens.css, like everything else.
export const viewport: Viewport = {
  themeColor: tokens.primary,
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={settings.language === 'hi' ? 'hi' : 'en'}
      data-theme={settings.theme}
      suppressHydrationWarning // the intro's pre-paint script may set data-intro
      className={`${jakarta.variable} ${grotesk.variable} ${hind.variable}`}
    >
      <head>
        {/* before React: pick this visit's opening film before the cover paints (M0-R), and keep an early install
            prompt for the Install button (M0-W) */}
        <script dangerouslySetInnerHTML={{ __html: `${INTRO_BEFORE_PAINT};${INSTALL_CATCHER}` }} />
      </head>
      <body className="min-h-dvh bg-bg text-text antialiased">
        <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
      </body>
    </html>
  );
}
