import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import { MailService } from '../src/mail/mail.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createAdmin, createTestApp, loginAs, resetDatabase } from './helpers.js';

const NEW_PASSWORD = 'a brand new passphrase';

describe('Password reset and session revocation (AUTH-006, AUTH-009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let outbox: MailService['outbox'];
  const http = () => request(app.getHttpServer());

  /** The token from the newest reset email. */
  const tokenFromEmail = () => {
    const text = outbox.at(-1)?.text ?? '';
    return new URL(text.match(/https?:\/\/\S+/)![0]).searchParams.get('token')!;
  };
  const forgot = (email: string) =>
    http().post('/api/v1/auth/forgot-password').send({ email }).expect(200);

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    outbox = app.get(MailService).outbox;
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    outbox.length = 0;
  });

  it('answers the same for unknown emails and sends nothing', async () => {
    const { body } = await forgot('nobody@omooye.test');
    expect(body.message).toBe('If that email has an account, a reset link is on its way.');
    expect(outbox).toHaveLength(0);
  });

  it('emails a single-use link, changes the password and signs out every session', async () => {
    const admin = await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    const cookie = await loginAs(app, admin.email);

    await forgot(admin.email);
    expect(outbox[0]).toMatchObject({ to: [admin.email] });
    const token = tokenFromEmail();
    const stored = await prisma.passwordResetToken.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);

    await http().post('/api/v1/auth/reset-password').send({ token, password: 'short' }).expect(422);
    await http()
      .post('/api/v1/auth/reset-password')
      .send({ token, password: NEW_PASSWORD })
      .expect(200);

    await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(401);
    await http()
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: NEW_PASSWORD })
      .expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'admin.password_reset' } })).toBe(1);

    const again = await http()
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'yet another passphrase' })
      .expect(422);
    expect(again.body.message).toContain('invalid or has expired');
  });

  it('only honours the newest link, and not after 30 minutes', async () => {
    const admin = await createAdmin(prisma);
    await forgot(admin.email);
    const older = tokenFromEmail();
    await forgot(admin.email);
    const newer = tokenFromEmail();

    await http()
      .post('/api/v1/auth/reset-password')
      .send({ token: older, password: NEW_PASSWORD })
      .expect(422);

    await prisma.passwordResetToken.updateMany({
      where: { usedAt: null },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http()
      .post('/api/v1/auth/reset-password')
      .send({ token: newer, password: NEW_PASSWORD })
      .expect(422);
  });

  it("lets a Super Admin end all of another user's sessions", async () => {
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    const rep = await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE);
    const superAdmin = await loginAs(app, 'super_admin@omooye.test');
    const repCookie = await loginAs(app, rep.email);
    await loginAs(app, rep.email);

    await http()
      .delete(`/api/v1/admin/users/${rep.id}/sessions`)
      .set('Cookie', repCookie)
      .expect(403);
    await http()
      .delete(`/api/v1/admin/users/${rep.id}/sessions`)
      .set('Cookie', superAdmin)
      .expect(204);

    await http().get('/api/v1/auth/me').set('Cookie', repCookie).expect(401);
    await http().get('/api/v1/auth/me').set('Cookie', superAdmin).expect(200);

    const users = await http().get('/api/v1/admin/users').set('Cookie', superAdmin).expect(200);
    expect(users.body.data.map((u: { email: string }) => u.email).sort()).toEqual([
      rep.email,
      'super_admin@omooye.test',
    ]);
    expect(JSON.stringify(users.body)).not.toContain('passwordHash');
    const [entry] = await prisma.auditLog.findMany({ where: { action: 'admin.sessions_revoked' } });
    expect(entry?.metadata).toMatchObject({ sessionsRevoked: 2 });
  });
});
