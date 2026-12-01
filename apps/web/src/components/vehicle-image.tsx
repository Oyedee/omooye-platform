'use client';

import Image, { type ImageProps } from 'next/image';
import { cloudinaryLoader } from '@/lib/cloudinary';

/**
 * next/image with the Cloudinary loader. The loader is a function, which can't cross from a
 * server component to a client one, so it's attached here.
 */
export function VehicleImage(props: Omit<ImageProps, 'loader'>) {
  // eslint-disable-next-line jsx-a11y/alt-text -- alt is required by ImageProps and passed through
  return <Image loader={cloudinaryLoader} {...props} />;
}
