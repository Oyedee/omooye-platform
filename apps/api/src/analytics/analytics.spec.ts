import { describe, expect, it } from 'vitest';
import { sessionHash, stripQuery } from './analytics.js';

describe('analytics helpers (AM-11)', () => {
  const secret = 'x'.repeat(32);

  it('gives the same visitor the same hash within a day and a new one the next day', () => {
    const morning = sessionHash('visitor-1', secret, new Date('2026-12-02T08:00:00Z'));
    const evening = sessionHash('visitor-1', secret, new Date('2026-12-02T22:00:00Z'));
    const tomorrow = sessionHash('visitor-1', secret, new Date('2026-12-03T08:00:00Z'));
    expect(morning).toBe(evening);
    expect(morning).not.toBe(tomorrow);
    expect(morning).toMatch(/^[0-9a-f]{64}$/);
  });

  it('drops query strings', () => {
    expect(stripQuery('/vehicles?search=ada')).toBe('/vehicles');
    expect(stripQuery('https://www.google.com/search?q=camry')).toBe(
      'https://www.google.com/search',
    );
    expect(stripQuery(undefined)).toBeNull();
  });
});
