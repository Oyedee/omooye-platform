import * as Sentry from '@sentry/nextjs';
import { sentryDsn, sentryOptions } from './lib/sentry-options';

/** Next.js calls this once per server runtime (DEP-005). */
export function register() {
  if (sentryDsn) Sentry.init(sentryOptions);
}

/** Reports errors thrown while rendering pages or running route handlers. */
export const onRequestError = Sentry.captureRequestError;
