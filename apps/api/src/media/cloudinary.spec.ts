import { describe, expect, it } from 'vitest';
import { deliveryUrl, signParams } from './cloudinary.js';

describe('Cloudinary helpers', () => {
  it('signs sorted parameters with the secret (Cloudinary documentation example)', () => {
    expect(
      signParams(
        {
          timestamp: 1315060510,
          public_id: 'sample_image',
          eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop',
        },
        'abcd',
      ),
    ).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });

  it('adds format, quality and width to delivery URLs', () => {
    expect(
      deliveryUrl('https://res.cloudinary.com/demo/image/upload/v1/omooye/vehicles/a/b.jpg', 400),
    ).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_400/v1/omooye/vehicles/a/b.jpg',
    );
  });
});
