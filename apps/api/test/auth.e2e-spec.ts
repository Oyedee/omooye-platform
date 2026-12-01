import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createAdmin, createTestApp, loginAs, resetDatabase, TEST_PASSWORD } from './helpers.js';

describe('Authentication (AUTH-001 to AUTH-008)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it('logs in, sets a secure session cookie and stores only its hash', async () => {
    const admin = await createAdmin(prisma);
    const response = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'SUPER_ADMIN@omooye.test ', password: TEST_PASSWORD })
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: 'Login successful',
      data: { user: { id: admin.id, name: admin.name, email: admin.email, role: 'SUPER_ADMIN' } },
    });

    const cookie = response.get('Set-Cookie')?.[0] ?? '';
    expect(cookie).toMatch(/^omooye_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(response.body.data.user).not.toHaveProperty('passwordHash');

    const token = cookie.split(';')[0]!.split('=')[1]!;
    const sessions = await prisma.adminSession.findMany();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sessions[0]!.tokenHash).not.toBe(token);
    expect(
      (await prisma.adminUser.findUniqueOrThrow({ where: { id: admin.id } })).lastLoginAt,
    ).not.toBeNull();
  });

  it.each([
    ['a wrong password', 'super_admin@omooye.test', 'not the password', true],
    ['an unknown email', 'nobody@omooye.test', TEST_PASSWORD, true],
    ['an inactive account', 'super_admin@omooye.test', TEST_PASSWORD, false],
  ])('rejects %s with the same message', async (_case, email, password, isActive) => {
    await createAdmin(prisma, AdminRole.SUPER_ADMIN, { isActive });
    const response = await http().post('/api/v1/auth/login').send({ email, password }).expect(401);
    expect(response.body).toEqual({ success: false, message: 'Email or password is incorrect' });
    expect(response.get('Set-Cookie')).toBeUndefined();
  });

  it('validates the login body', async () => {
    const response = await http().post('/api/v1/auth/login').send({ password: 'x' }).expect(422);
    expect(response.body.success).toBe(false);
    expect(response.body.errors).toContainEqual({
      field: 'email',
      message: 'Enter a valid email address',
    });
  });

  it('returns the current administrator for a valid session only', async () => {
    const admin = await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    await http().get('/api/v1/auth/me').expect(401, {
      success: false,
      message: 'Authentication required',
    });
    await http().get('/api/v1/auth/me').set('Cookie', 'omooye_session=forged').expect(401);

    const cookie = await loginAs(app, admin.email);
    const response = await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
    expect(response.body.data.user).toMatchObject({ id: admin.id, role: 'INVENTORY_MANAGER' });
  });

  it('logs out by revoking the session', async () => {
    const admin = await createAdmin(prisma);
    const cookie = await loginAs(app, admin.email);

    const response = await http().post('/api/v1/auth/logout').set('Cookie', cookie).expect(204);
    expect(response.get('Set-Cookie')?.[0]).toMatch(/omooye_session=;/);
    await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(401);
    expect((await prisma.adminSession.findFirstOrThrow()).revokedAt).not.toBeNull();
  });

  it('rejects expired sessions and sessions of deactivated users', async () => {
    const admin = await createAdmin(prisma);
    const cookie = await loginAs(app, admin.email);

    await prisma.adminSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(401);

    const fresh = await loginAs(app, admin.email);
    await prisma.adminUser.update({ where: { id: admin.id }, data: { isActive: false } });
    await http().get('/api/v1/auth/me').set('Cookie', fresh).expect(401);
  });

  it('rate-limits login to five attempts a minute per email', async () => {
    const body = { email: 'limited@omooye.test', password: 'wrong password' };
    for (let attempt = 1; attempt <= 5; attempt++) {
      await http().post('/api/v1/auth/login').send(body).expect(401);
    }
    const response = await http().post('/api/v1/auth/login').send(body).expect(429);
    expect(response.body).toEqual({
      success: false,
      message: 'Too many requests. Try again later.',
    });
  });

  it('blocks state-changing requests from another origin', async () => {
    await createAdmin(prisma);
    await http()
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'super_admin@omooye.test', password: TEST_PASSWORD })
      .expect(403, { success: false, message: 'Request origin not allowed' });
  });
});
