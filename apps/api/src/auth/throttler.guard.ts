import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Rate limits per client IP. Sign-in and password-reset requests are counted per IP and email,
 * so one person mistyping can't lock out everyone in the same office. Every other route
 * (enquiries included) counts per IP alone, so changing the email doesn't reset the count.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const ip = typeof req.ip === 'string' ? req.ip : 'unknown';
    const url = typeof req.url === 'string' ? req.url : '';
    if (!url.includes('/auth/')) return ip;
    const body = req.body as { email?: unknown } | undefined;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    return email ? `${ip}:${email}` : ip;
  }
}
