/**
 * Product choices that are still UNDECIDED (kickoff brief). Each is a setting with a sensible default,
 * so changing one later is a config edit, not a refactor. See docs/decisions.md (provisional items).
 */
export type Language = 'en' | 'hinglish' | 'hi';
export type Theme = 'light' | 'dark' | 'system';

export const settings = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'SalonChalo', // brand name, still one value (M0-G)
  language: 'en' as Language, // English first; Hinglish / हिन्दी after Stage 1 (M0-H, lib/copy.ts)
  theme: 'light' as Theme, // tokens.css has no dark variant yet
  haptics: true, // "leave now" and booking confirmation
  chimes: true, // Counter Board actions and the watchdog question
  // Google OAuth web client id (public, not a secret): our own Google button. Server-side only; pages pass it down.
  googleClientId:
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID || '',
  // public address of the app: canonical links, sitemap, calendar entries. Vercel's production domain if unset (M0-X)
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
  ).replace(/\/$/, ''),
  // Google Search Console's HTML-tag check (the content="…" value); empty = no tag
  googleVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '', // shown on /privacy and /terms
  demoLogin: process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === 'true' && process.env.NODE_ENV !== 'production',
  defaultLocation: {
    lat: Number(process.env.NEXT_PUBLIC_DEFAULT_LAT ?? 26.4744),
    lng: Number(process.env.NEXT_PUBLIC_DEFAULT_LNG ?? 80.2934),
    label: 'Kakadeo, Kanpur',
    area: 'Kakadeo',
    detail: 'Kanpur, Uttar Pradesh',
  },
};

/** Home "What would you like done today?" tiles: each maps to service names in a shop's catalogue. */
export const SERVICE_TILES = [
  { key: 'haircut', label: 'Haircut', icon: 'scissors', services: ['Haircut'] },
  { key: 'cut_beard', label: 'Cut + Beard', icon: 'combo', services: ['Haircut', 'Beard'] },
  { key: 'beard', label: 'Beard', icon: 'beard', services: ['Beard'] },
  { key: 'facial', label: 'Facial', icon: 'sparkles', services: ['Facial'] },
] as const;
export type TileKey = (typeof SERVICE_TILES)[number]['key'];
export const DEFAULT_TILE: TileKey = 'haircut';
