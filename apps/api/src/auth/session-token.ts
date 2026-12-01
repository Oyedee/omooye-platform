import { createHmac, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'omooye_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** How stale `last_seen_at` may get before a request refreshes it. */
export const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

/** A 256-bit random token for the cookie. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Only this keyed hash is stored (AM-14), so a leaked `admin_sessions` table is useless
 * without SESSION_SECRET. Hex SHA-256 is 64 characters, matching `token_hash`.
 */
export function hashSessionToken(token: string, secret: string): string {
  return createHmac('sha256', secret).update(token).digest('hex');
}
