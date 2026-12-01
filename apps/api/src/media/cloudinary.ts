import { createHash } from 'node:crypto';

/**
 * Cloudinary request signing: SHA-1 of the parameters sorted by name, joined as
 * `a=1&b=2`, followed by the API secret. Empty values are left out.
 */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const payload = Object.keys(params)
    .filter((key) => params[key] !== '' && params[key] !== undefined)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1')
    .update(payload + apiSecret)
    .digest('hex');
}

/**
 * A delivery URL with automatic format and quality, sized for its slot (AM-08):
 * `…/image/upload/v123/x.jpg` → `…/image/upload/f_auto,q_auto,w_400/v123/x.jpg`.
 */
export function deliveryUrl(secureUrl: string, width: number): string {
  return secureUrl.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width}/`);
}
