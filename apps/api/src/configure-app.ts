import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.js';

/** Settings shared by the running server and the end-to-end tests. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: config.get('FRONTEND_URL', { infer: true }), credentials: true });
  app.enableShutdownHooks();
}
