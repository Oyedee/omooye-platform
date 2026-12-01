import type { ImageLoaderProps } from 'next/image';

/**
 * AM-08: vehicle photos come from Cloudinary in the browser's best format and a width
 * matched to the slot (`f_auto,q_auto,w_…`), so Next.js doesn't resize them again.
 */
export function cloudinaryLoader({ src, width }: ImageLoaderProps) {
  if (!src.includes('/image/upload/')) return src;
  return src.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
}
