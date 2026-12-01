import { describe, expect, it } from 'vitest';
import { AdminRole, AvailabilityStatus } from '../../generated/prisma/client.js';
import { availabilityChange, canMakeChange } from './availability.js';
import { publishProblems, publishWarnings } from './publish-check.js';

const { AVAILABLE, RESERVED, SOLD } = AvailabilityStatus;

describe('availabilityChange', () => {
  it.each([
    [AVAILABLE, RESERVED, 'reserve'],
    [RESERVED, AVAILABLE, 'release'],
    [AVAILABLE, SOLD, 'sell'],
    [RESERVED, SOLD, 'sell'],
    [SOLD, AVAILABLE, 'reverseSale'],
  ] as const)('%s → %s is %s', (from, to, change) => {
    expect(availabilityChange(from, to)).toBe(change);
  });

  it.each([
    [SOLD, RESERVED],
    [AVAILABLE, AVAILABLE],
    [RESERVED, RESERVED],
    [SOLD, SOLD],
  ] as const)('rejects %s → %s', (from, to) => {
    expect(availabilityChange(from, to)).toBeNull();
  });

  it('keeps reversing a sale to Super Admins and reserving away from sales reps', () => {
    expect(canMakeChange('reverseSale', AdminRole.INVENTORY_MANAGER)).toBe(false);
    expect(canMakeChange('reverseSale', AdminRole.SUPER_ADMIN)).toBe(true);
    expect(canMakeChange('reserve', AdminRole.SALES_REPRESENTATIVE)).toBe(false);
    expect(canMakeChange('reserve', AdminRole.INVENTORY_MANAGER)).toBe(true);
  });
});

describe('publish check', () => {
  const ready = {
    price: { toNumber: () => 16700 },
    year: 2022,
    vin: '4T1B11HK5JU123456',
    description: 'Well-maintained Toyota Camry.',
    customsStatus: 'CLEARED',
    registrationStatus: 'REGISTERED',
    images: [{ isPrimary: true }],
  };

  it('passes a complete vehicle', () => {
    expect(publishProblems(ready)).toEqual([]);
  });

  it('needs a primary image and a VIN', () => {
    const fields = publishProblems({ ...ready, vin: null, images: [{ isPrimary: false }] }).map(
      (p) => p.field,
    );
    expect(fields).toEqual(['images', 'vin']);
  });

  it('warns below eight photos', () => {
    expect(publishWarnings(ready)).toHaveLength(1);
    expect(publishWarnings({ images: Array(8).fill({ isPrimary: false }) })).toEqual([]);
  });
});
