import { describe, expect, it } from 'vitest';
import { median, resolveRange } from './range.js';

const now = new Date('2026-12-02T15:00:00Z');

describe('resolveRange', () => {
  it('defaults to the last 30 days including today', () => {
    const range = resolveRange(undefined, undefined, now);
    expect(range).toMatchObject({ from: '2026-11-03', to: '2026-12-02', days: 30, bucket: 'day' });
    if (typeof range !== 'string') expect(range.end.toISOString()).toBe('2026-12-03T00:00:00.000Z');
  });

  it('groups long ranges by week and rejects bad ones', () => {
    expect(resolveRange('2026-01-01', '2026-12-01', now)).toMatchObject({ bucket: 'week' });
    expect(resolveRange('2026-12-02', '2026-12-01', now)).toBeTypeOf('string');
    expect(resolveRange('2024-01-01', '2026-12-01', now)).toBeTypeOf('string');
    expect(resolveRange('2026-13-45', undefined, now)).toBeTypeOf('string');
  });
});

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});
