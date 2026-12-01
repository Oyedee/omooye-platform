import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { FieldError } from './api-response.js';

/** 422 with the spec's error shape: `{ success: false, message, errors: [{ field, message }] }`. */
export function validationFailed(
  errors: FieldError[],
  message = 'Validation failed',
): UnprocessableEntityException {
  return new UnprocessableEntityException({ success: false, message, errors });
}

/** 422 for a business rule that isn't about one field. */
export function ruleBroken(message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({ success: false, message });
}

/** 409: the record is in the wrong state, or someone else changed it first. */
export function conflict(message: string): ConflictException {
  return new ConflictException({ success: false, message });
}

export function notFound(message: string): NotFoundException {
  return new NotFoundException({ success: false, message });
}
