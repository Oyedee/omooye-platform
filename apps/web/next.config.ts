import type { NextConfig } from 'next';

const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').origin;
/**
 * When API_URL is set, this site forwards /api/v1/* to it. Pointing NEXT_PUBLIC_API_URL at
 * this site's own /api/v1 then keeps the admin session cookie first-party, which browsers
 * need when the site and the API have no shared domain (*.vercel.app and *.onrender.com).
 */
const apiProxyTarget = process.env.API_URL?.replace(/\/+$/, '') || undefined;
const isProduction = process.env.NODE_ENV === 'production';
// HTTPS-only rules would break `next start` on http://localhost, so they follow the site URL.
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://');

/**
 * QA-007: Content-Security-Policy for production builds. Scripts and styles allow
 * 'unsafe-inline' because Next.js inlines its bootstrap without nonces; everything else is
 * limited to this site, the API, Cloudinary (images and dashboard uploads) and Sentry.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin} https://api.cloudinary.com https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isHttps ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(isProduction
    ? [
        { key: 'Content-Security-Policy', value: csp },
        ...(isHttps
          ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
          : []),
      ]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    return apiProxyTarget
      ? [{ source: '/api/v1/:path*', destination: `${apiProxyTarget}/:path*` }]
      : [];
  },
};

export default nextConfig;
