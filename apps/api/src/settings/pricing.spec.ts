import { describe, expect, it } from 'vitest';
import { freshRate, mileageInKm, ngnEquivalent, vinLastSix } from './pricing.js';

const now = new Date('2026-12-01T12:00:00Z');

describe('pricing helpers', () => {
  it('uses a rate set within 7 days and ignores older or malformed ones', () => {
    expect(freshRate({ rate: 1600, setAt: '2026-11-28T09:00:00Z' }, now)?.rate).toBe(1600);
    expect(freshRate({ rate: 1600, setAt: '2026-11-20T09:00:00Z' }, now)).toBeNull();
    expect(freshRate({ rate: '1600', setAt: '2026-11-30T09:00:00Z' }, now)).toBeNull();
    expect(freshRate(null, now)).toBeNull();
  });

  it('rounds the NGN equivalent to the nearest ₦50,000', () => {
    const rate = { rate: 1587.5, setAt: now };
    expect(ngnEquivalent(16700, rate)).toBe(26_500_000); // 26,511,250
    expect(ngnEquivalent(16700, null)).toBeNull();
  });

  it('converts miles to km and masks VINs', () => {
    expect(mileageInKm(32000, 'MI')).toBe(51499);
    expect(mileageInKm(88000, 'KM')).toBe(88000);
    expect(vinLastSix('4T1B11HK5JU123456')).toBe('123456');
  });
});
