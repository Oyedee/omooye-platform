import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/http/http-exception.filter.js';
import { originCheck } from './common/http/origin-check.js';
import { createValidationPipe } from './common/http/validation.js';
import type { Env } from './config/env.js';

/** Settings shared by the running server and the end-to-end tests. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const frontendUrl = config.get('FRONTEND_URL', { infer: true });

  const express = app as NestExpressApplication;
  // Behind one proxy (Railway/Render) req.ip is the client's address, which rate limits key on.
  if (config.get('NODE_ENV', { infer: true }) === 'production') express.set('trust proxy', 1);

  // Security headers (QA-007). The API serves JSON only, so the CSP forbids everything else.
  express.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(cookieParser());
  app.use(originCheck(frontendUrl));
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: frontendUrl, credentials: true });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
}
