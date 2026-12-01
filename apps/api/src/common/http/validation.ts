import { ValidationPipe, type ValidationError } from '@nestjs/common';
import type { FieldError } from './api-response.js';
import { validationFailed } from './errors.js';

function flatten(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    // One message per field. A missing value fails every rule, so prefer the type rule
    // (isString, isEnum, …), whose message says what to enter, over length limits.
    const constraints = Object.entries(error.constraints ?? {});
    const chosen = constraints.find(([rule]) => rule.startsWith('is')) ?? constraints[0];
    const own = chosen ? [{ field, message: chosen[1] }] : [];
    return [...own, ...flatten(error.children ?? [], field)];
  });
}

/** Global DTO validation: strip unknown fields, reject them, coerce types, 422 on failure. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => validationFailed(flatten(errors)),
  });
}
