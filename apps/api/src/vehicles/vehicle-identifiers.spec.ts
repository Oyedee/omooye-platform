import { describe, expect, it } from 'vitest';
import { buildVehicleSlug, formatStockNumber, slugify } from './vehicle-identifiers.js';

describe('vehicle identifiers', () => {
  it('pads stock numbers to five digits', () => {
    expect(formatStockNumber(1)).toBe('OMO-00001');
    expect(formatStockNumber(123456n)).toBe('OMO-123456');
  });

  it('builds a slug from year, make, model and stock number', () => {
    expect(
      buildVehicleSlug({
        year: 2022,
        make: 'Mercedes-Benz',
        model: 'E-Class',
        stockNumber: 'OMO-00042',
      }),
    ).toBe('2022-mercedes-benz-e-class-omo-00042');
  });

  it('strips accents and punctuation', () => {
    expect(slugify('  Citroën C4 (2020)! ')).toBe('citroen-c4-2020');
  });
});
