import * as Sentry from '@sentry/node';

/**
 * DEP-005: error monitoring with Sentry. Imported first in main.ts so it can instrument
 * everything after it. Off unless SENTRY_DSN is set (it is required in production).
 * No request bodies, cookies or IP addresses are sent: they can hold phone numbers,
 * session tokens and other personal data (PRD §6, AM-07).
 */
const dsn = process.env.SENTRY_DSN?.trim();
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    release: process.env.RENDER_GIT_COMMIT,
    // Collect nothing personal: no user info, cookies, bodies or query strings.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: ['user-agent', 'content-type'] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0,
    // Belt and braces, should an integration attach request data anyway.
    beforeSend(event) {
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        if (event.request.headers) {
          delete event.request.headers.cookie;
          delete event.request.headers.authorization;
        }
        delete event.request.query_string;
      }
      delete event.user;
      return event;
    },
  });
}

export { Sentry };
