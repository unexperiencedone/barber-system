import { SerwistProvider } from '@serwist/turbopack/react';
import { tokens } from '@/lib/tokens';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { settings } from '@/lib/settings';
import './globals.css';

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
    <html lang={settings.language === 'hi' ? 'hi' : 'en'} data-theme={settings.theme}>
      <body className="min-h-dvh bg-bg text-text antialiased">
        <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
      </body>
    </html>
  );
}
