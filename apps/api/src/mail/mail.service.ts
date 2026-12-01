import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

export interface MailMessage {
  to: string[];
  subject: string;
  text: string;
}

/**
 * Transactional email through Resend (PRD §19). Without RESEND_API_KEY (development and
 * tests) messages are kept in `outbox` and only the subject is logged: bodies can carry
 * reset links, which must never reach the logs.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey: string | undefined;
  private readonly from: string;
  readonly outbox: MailMessage[] = [];

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('RESEND_API_KEY', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
  }

  /** Never throws: a failed email is logged, and the caller's work still stands. */
  async send(message: MailMessage): Promise<boolean> {
    if (!message.to.length) return false;
    if (!this.apiKey) {
      this.outbox.push(message);
      this.logger.log(`Email not sent (no RESEND_API_KEY): "${message.subject}"`);
      return true;
    }
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: this.from, ...message }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        this.logger.error(`Resend refused "${message.subject}": HTTP ${response.status}`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error(`Could not send "${message.subject}": ${(error as Error).message}`);
      return false;
    }
  }
}
