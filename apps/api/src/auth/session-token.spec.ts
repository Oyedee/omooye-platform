import { describe, expect, it } from 'vitest';
import { generateSessionToken, hashSessionToken } from './session-token.js';

describe('session tokens', () => {
  it('generates distinct 43-character tokens', () => {
    const a = generateSessionToken();
    expect(a).toHaveLength(43);
    expect(generateSessionToken()).not.toBe(a);
  });

  it('hashes to 64 hex characters that depend on the secret', () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token, 's'.repeat(32));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token, 's'.repeat(32))).toBe(hash);
    expect(hashSessionToken(token, 't'.repeat(32))).not.toBe(hash);
  });
});
