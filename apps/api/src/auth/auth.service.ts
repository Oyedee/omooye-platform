import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { notFound } from '../common/http/errors.js';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SessionUser } from './auth.types.js';
import { timingSafeDummyHash, verifyPassword } from './password.js';
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_TOUCH_INTERVAL_MS,
  SESSION_TTL_MS,
} from './session-token.js';

export interface LoginResult {
  user: SessionUser;
  token: string;
  expiresAt: Date;
}

const userSelect = { id: true, name: true, email: true, role: true } as const;

@Injectable()
export class AuthService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get('SESSION_SECRET', { infer: true });
  }

  hashToken(token: string): string {
    return hashSessionToken(token, this.secret);
  }

  /** Returns null for an unknown email, a wrong password or an inactive account alike. */
  async login(
    email: string,
    password: string,
    client: { ipAddress?: string; userAgent?: string },
  ): Promise<LoginResult | null> {
    const account = await this.prisma.adminUser.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    const passwordOk = await verifyPassword(
      account?.passwordHash ?? (await timingSafeDummyHash()),
      password,
    );
    if (!account || !passwordOk || !account.isActive) return null;

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.prisma.$transaction([
      this.prisma.adminSession.create({
        data: {
          userId: account.id,
          tokenHash: this.hashToken(token),
          expiresAt,
          ipAddress: client.ipAddress?.slice(0, 45),
          userAgent: client.userAgent?.slice(0, 255),
        },
      }),
      this.prisma.adminUser.update({
        where: { id: account.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    const { id, name, role } = account;
    return { user: { id, name, email: account.email, role }, token, expiresAt };
  }

  /** The signed-in user for a cookie token, or null if the session is unknown, ended or expired. */
  async resolveSession(token: string): Promise<{ user: SessionUser; tokenHash: string } | null> {
    const tokenHash = this.hashToken(token);
    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash },
      include: { user: { select: { ...userSelect, isActive: true } } },
    });
    const now = Date.now();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= now ||
      !session.user.isActive
    ) {
      return null;
    }

    if (now - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
      await this.prisma.adminSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now) },
      });
    }

    const { isActive: _isActive, ...user } = session.user;
    return { user, tokenHash };
  }

  async logout(tokenHash: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * AUTH-009: ends every session a user has, for example after a lost laptop. Deactivating a
   * user should call this too; until then an inactive user's sessions already stop working.
   */
  async revokeAllSessions(userId: string, actor: Actor): Promise<number> {
    const target = await this.prisma.adminUser.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!target) throw notFound('Administrator not found');

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.adminSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(tx, {
        userId: actor.user.id,
        action: 'admin.sessions_revoked',
        entityType: 'AdminUser',
        entityId: userId,
        metadata: { email: target.email, sessionsRevoked: count },
        ipAddress: actor.ipAddress,
      });
      return count;
    });
  }
}
