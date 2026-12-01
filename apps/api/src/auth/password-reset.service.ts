import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import { ruleBroken } from '../common/http/errors.js';
import type { Env } from '../config/env.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { hashPassword } from './password.js';
import { generateSessionToken } from './session-token.js';

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const INVALID_LINK = 'This reset link is invalid or has expired. Request a new one.';

/**
 * AUTH-006 (AM-14): reset tokens are random, stored only as an HMAC, last 30 minutes and
 * work once. A successful reset signs the user out everywhere.
 */
@Injectable()
export class PasswordResetService {
  private readonly resetUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.resetUrl = new URL(
      '/admin/reset-password',
      config.get('FRONTEND_URL', { infer: true }),
    ).href;
  }

  /**
   * Always resolves the same way, so the response doesn't reveal which emails have accounts.
   * The email is sent in the background for the same reason: response time doesn't either.
   */
  async request(email: string): Promise<void> {
    const user = await this.prisma.adminUser.findUnique({ where: { email } });
    if (!user?.isActive) return;

    const token = generateSessionToken();
    const now = new Date();
    await this.prisma.$transaction([
      // Only the newest link works.
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: this.auth.hashToken(token),
          expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
        },
      }),
    ]);

    const link = `${this.resetUrl}?token=${encodeURIComponent(token)}`;
    void this.mail.send({
      to: [user.email],
      subject: 'Reset your OMO-OYE dashboard password',
      text: [
        `Hello ${user.name},`,
        '',
        'Someone asked to reset the password for your OMO-OYE dashboard account.',
        `Choose a new password here within 30 minutes: ${link}`,
        '',
        "If it wasn't you, ignore this email. Your password stays the same.",
      ].join('\n'),
    });
  }

  async reset(token: string, password: string, ipAddress?: string): Promise<void> {
    const tokenHash = this.auth.hashToken(token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, isActive: true } } },
    });
    const now = new Date();
    if (!record || record.usedAt || record.expiresAt <= now || !record.user.isActive) {
      throw ruleBroken(INVALID_LINK);
    }

    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      // Claim the token; a second request with the same link finds it used.
      const { count } = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (count === 0) throw ruleBroken(INVALID_LINK);
      await tx.adminUser.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      const { count: revoked } = await tx.adminSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await this.audit.record(tx, {
        userId: record.userId,
        action: 'admin.password_reset',
        entityType: 'AdminUser',
        entityId: record.userId,
        metadata: { sessionsRevoked: revoked },
        ipAddress,
      });
    });
  }
}
