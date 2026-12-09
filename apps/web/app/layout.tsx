import { SerwistProvider } from '@serwist/turbopack/react';
import { tokens } from '@/lib/tokens';
import type { Metadata, Viewport } from 'next';
import { Hind, Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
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

export const metadata: Metadata = {
  applicationName: settings.appName,
  title: { default: settings.appName, template: `%s · ${settings.appName}` },
  description: 'Book a barber slot near you and know exactly when to leave.',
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
      <body className="min-h-dvh bg-bg text-text antialiased">
        <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
      </body>
    </html>
  );
}
