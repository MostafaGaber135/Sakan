import type { NextConfig } from 'next';

// The page Content-Security-Policy carries a per-request nonce, so src/proxy.ts sets it.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Chat voice notes need the microphone and location sharing needs geolocation, on this site only.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const CLIENT_CACHE_SECONDS = { dynamic: 30, static: 300 };

const serviceWorkerHeaders = [
  { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
  { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
  { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  // The share card font is read from disk, so it has to be shipped with the image routes.
  outputFileTracingIncludes: {
    '/opengraph-image': ['./assets/og/**/*'],
    '/invitations/*/opengraph-image': ['./assets/og/**/*'],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '5mb',
    },
    staleTimes: CLIENT_CACHE_SECONDS,
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/sw.js', headers: serviceWorkerHeaders },
    ];
  },
};

export default nextConfig;
