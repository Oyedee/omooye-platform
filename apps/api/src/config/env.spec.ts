import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://localhost:5432/omooye_test',
  SESSION_SECRET: 'x'.repeat(32),
  ANALYTICS_HASH_SALT_SECRET: 'y'.repeat(32),
};

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.FRONTEND_URL).toBe('http://localhost:3000');
  });

  it('rejects a short session secret', () => {
    expect(() => validateEnv({ ...base, SESSION_SECRET: 'short' })).toThrow(/SESSION_SECRET/);
  });

  it('rejects a non-PostgreSQL database URL', () => {
    expect(() => validateEnv({ ...base, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('requires service credentials in production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/CLOUDINARY_CLOUD_NAME/);
  });

  it('treats empty optional values as unset', () => {
    expect(validateEnv({ ...base, SENTRY_DSN: '' }).SENTRY_DSN).toBeUndefined();
  });

  it('defaults the cookie to SameSite=Lax and accepts only lax or none', () => {
    expect(validateEnv(base).COOKIE_SAME_SITE).toBe('lax');
    expect(validateEnv({ ...base, COOKIE_SAME_SITE: 'none' }).COOKIE_SAME_SITE).toBe('none');
    expect(() => validateEnv({ ...base, COOKIE_SAME_SITE: 'strict' })).toThrow(/COOKIE_SAME_SITE/);
  });

  it('trusts one proxy by default and accepts a small number of hops', () => {
    expect(validateEnv(base).TRUST_PROXY_HOPS).toBe(1);
    expect(validateEnv({ ...base, TRUST_PROXY_HOPS: '2' }).TRUST_PROXY_HOPS).toBe(2);
    expect(() => validateEnv({ ...base, TRUST_PROXY_HOPS: '0' })).toThrow(/TRUST_PROXY_HOPS/);
  });
});
