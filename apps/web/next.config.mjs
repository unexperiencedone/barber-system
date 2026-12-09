import { withSerwist } from '@serwist/turbopack';

// One .env for the whole repo (root). Existing environment variables win.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  // no root .env (CI / production use real environment variables)
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Internal workspace packages are shipped as TypeScript source (build log, step 1).
  transpilePackages: ['@barber/core', '@barber/db', '@barber/ui'],
  reactStrictMode: true,
  // Customers' Google profile photos (lib/data.ts me())
  images: { remotePatterns: [{ protocol: 'https', hostname: 'lh3.googleusercontent.com' }] },
  // lib/tokens.ts reads this one file at runtime (manifest, theme-color, icon): ship it with the server.
  outputFileTracingIncludes: { '/**': ['../../packages/ui/tokens.css'] },
  // the landing page moved from /welcome to the front page (M0-Y)
  redirects: async () => [{ source: '/welcome', destination: '/', permanent: true }],
};

export default withSerwist(nextConfig);
