import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

const DEFAULT_MESSAGES: Partial<Record<number, string>> = {
  [HttpStatus.UNAUTHORIZED]: 'Authentication required',
  [HttpStatus.FORBIDDEN]: 'You do not have permission to do this',
  [HttpStatus.NOT_FOUND]: 'Resource not found',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too many requests. Try again later.',
};

/** Every error leaves the API as `{ success: false, message, errors? }`, never a stack trace. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && 'success' in body) {
        response.status(status).json(body);
        return;
      }
      const raw = typeof body === 'string' ? body : (body as { message?: unknown }).message;
      const message =
        status === HttpStatus.TOO_MANY_REQUESTS || typeof raw !== 'string'
          ? (DEFAULT_MESSAGES[status] ?? exception.message)
          : raw;
      response.status(status).json({ success: false, message });
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2002') {
      response
        .status(HttpStatus.CONFLICT)
        .json({ success: false, message: 'A record with these details already exists' });
      return;
    }

    // Only unexpected failures reach Sentry; 4xx answers are the API working as designed.
    Sentry.captureException(exception);
    this.logger.error(exception instanceof Error ? exception.stack : exception);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ success: false, message: 'Internal server error' });
  }
}
