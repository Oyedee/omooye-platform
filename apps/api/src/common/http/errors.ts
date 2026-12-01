import { UnprocessableEntityException } from '@nestjs/common';
import type { FieldError } from './api-response.js';

/** 422 with the spec's error shape: `{ success: false, message, errors: [{ field, message }] }`. */
export function validationFailed(
  errors: FieldError[],
  message = 'Validation failed',
): UnprocessableEntityException {
  return new UnprocessableEntityException({ success: false, message, errors });
}
