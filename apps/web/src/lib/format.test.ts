import { describe, expect, it } from 'vitest';
import { cloudinaryLoader } from './cloudinary';
import { formatMileage, formatNgn, formatUsd, titleCase, vehicleMeta } from './format';
import { contactFrom, vehicleWhatsappText, whatsappLink } from './site';

describe('formatting', () => {
  it('shows USD without cents and NGN as given', () => {
    expect(formatUsd(16700)).toBe('$16,700');
    expect(formatNgn(26_700_000)).toMatch(/₦\s?26,700,000/);
  });

  it('shows mileage in its unit with km beside miles (AM-02)', () => {
    expect(formatMileage({ mileage: 32000, mileageUnit: 'MI', mileageKm: 51499 })).toBe(
      '32,000 mi (51,499 km)',
    );
    expect(formatMileage({ mileage: 88000, mileageUnit: 'KM', mileageKm: 88000 })).toBe(
      '88,000 km',
    );
    expect(formatMileage({ mileage: null, mileageUnit: 'KM', mileageKm: null })).toBeNull();
  });

  it('builds the card meta line and sentence-cases enum values', () => {
    expect(titleCase('AUTOMATIC')).toBe('Automatic');
    expect(
      vehicleMeta({
        condition: 'USED_CLEAN',
        transmission: 'AUTOMATIC',
        mileage: null,
        mileageUnit: 'KM',
        mileageKm: null,
      } as never),
    ).toBe('Used, no salvage history · Automatic');
  });
});

describe('Cloudinary loader (AM-08)', () => {
  it('asks Cloudinary for the right format, quality and width', () => {
    expect(
      cloudinaryLoader({ src: 'https://res.cloudinary.com/x/image/upload/v1/a.jpg', width: 640 }),
    ).toBe('https://res.cloudinary.com/x/image/upload/f_auto,q_auto,c_limit,w_640/v1/a.jpg');
    expect(cloudinaryLoader({ src: '/brand/logo.png', width: 640 })).toBe('/brand/logo.png');
  });
});

describe('contact and WhatsApp links (FR-005)', () => {
  it('falls back to the design system contact block', () => {
    const contact = contactFrom(null);
    expect(contact.phoneHref).toBe('tel:+19095299988');
    expect(contact.whatsappDigits).toBeNull();
  });

  it('pre-fills a vehicle message with name, stock number, prices and link, URL-encoded', () => {
    const text = vehicleWhatsappText(
      {
        title: '2022 Toyota Camry',
        stockNumber: 'OMO-00001',
        price: 16700,
        priceNgn: 26_700_000,
        slug: '2022-toyota-camry-omo-00001',
      },
      formatUsd,
      formatNgn,
    );
    expect(text).toContain('2022 Toyota Camry (OMO-00001)');
    expect(text).toContain('$16,700');
    expect(text).toContain('https://www.omooye.test/vehicles/2022-toyota-camry-omo-00001');
    const link = whatsappLink('2348031234567', text);
    expect(link.startsWith('https://wa.me/2348031234567?text=')).toBe(true);
    expect(decodeURIComponent(link.split('text=')[1]!)).toBe(text);
  });
});
