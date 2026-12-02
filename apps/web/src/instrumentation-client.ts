import * as Sentry from '@sentry/nextjs';
import { sentryDsn, sentryOptions } from './lib/sentry-options';

// DEP-005: browser errors. Runs before the app's own scripts.
if (sentryDsn) Sentry.init(sentryOptions);
