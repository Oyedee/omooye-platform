import type { init } from '@sentry/nextjs';

/**
 * DEP-005: shared Sentry settings for the browser and the server. Off unless
 * NEXT_PUBLIC_SENTRY_DSN is set. No personal data: no user info, cookies, request bodies or
 * query strings (search terms can be names; reset links carry tokens). No session replay.
 */
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;

export const sentryOptions: Parameters<typeof init>[0] = {
  dsn: sentryDsn,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpBodies: [],
    urlQueryParams: false,
  },
};
