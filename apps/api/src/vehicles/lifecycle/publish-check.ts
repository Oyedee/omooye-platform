import type { FieldError } from '../../common/http/api-response.js';

/** Fewer photos than this publishes with a warning, not a block (AM-05). */
export const RECOMMENDED_IMAGE_COUNT = 8;

export interface PublishWarning {
  code: 'FEW_IMAGES';
  message: string;
}

interface Publishable {
  price: { toNumber(): number };
  year: number;
  vin: string | null;
  description: string;
  customsStatus: string | null;
  registrationStatus: string | null;
  images: { isPrimary: boolean }[];
}

/**
 * What stops a vehicle being published (API spec §13): a primary image (BR-005), a positive
 * price (BR-007), a sensible year, and the VIN, customs and registration status (BR-016).
 * Make, model and category are checked separately against the catalogue.
 */
export function publishProblems(vehicle: Publishable, now = new Date()): FieldError[] {
  const problems: FieldError[] = [];
  if (!vehicle.images.some((image) => image.isPrimary)) {
    problems.push({ field: 'images', message: 'Add a primary image before publishing' });
  }
  if (!(vehicle.price.toNumber() > 0)) {
    problems.push({ field: 'price', message: 'Price must be greater than zero' });
  }
  if (vehicle.year < 1950 || vehicle.year > now.getFullYear() + 1) {
    problems.push({ field: 'year', message: 'Year is not valid' });
  }
  if (!vehicle.vin?.trim()) {
    problems.push({ field: 'vin', message: 'Add the VIN or chassis number before publishing' });
  }
  if (!vehicle.customsStatus) {
    problems.push({ field: 'customsStatus', message: 'Customs duty status is required' });
  }
  if (!vehicle.registrationStatus) {
    problems.push({ field: 'registrationStatus', message: 'Registration status is required' });
  }
  if (vehicle.description.trim().length < 10) {
    problems.push({ field: 'description', message: 'Add a description before publishing' });
  }
  return problems;
}

export function publishWarnings(vehicle: Pick<Publishable, 'images'>): PublishWarning[] {
  const count = vehicle.images.length;
  if (count >= RECOMMENDED_IMAGE_COUNT) return [];
  return [
    {
      code: 'FEW_IMAGES',
      message: `This vehicle has ${count} photo${count === 1 ? '' : 's'}. Listings sell better with at least ${RECOMMENDED_IMAGE_COUNT}.`,
    },
  ];
}
