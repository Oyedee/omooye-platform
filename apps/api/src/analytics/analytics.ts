import { createHmac } from 'node:crypto';

/**
 * AM-11: visitors are counted by a hash of their first-party visitor ID and a salt that
 * changes every UTC day, so the same browser can't be followed from one day to the next.
 * No IP address is stored.
 */
export function sessionHash(visitorId: string, secret: string, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  const dailySalt = createHmac('sha256', secret).update(day).digest();
  return createHmac('sha256', dailySalt).update(visitorId).digest('hex');
}

/** Keeps the path only: query strings can carry personal details (search terms, tokens). */
export function stripQuery(url: string | undefined, max = 500): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, 'https://placeholder.invalid');
    const path =
      parsed.origin === 'https://placeholder.invalid'
        ? parsed.pathname
        : `${parsed.origin}${parsed.pathname}`;
    return path.slice(0, max);
  } catch {
    return null;
  }
}
