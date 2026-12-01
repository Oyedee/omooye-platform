import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { AuditService } from '../audit/audit.service.js';
import type { Env } from '../config/env.js';
import { CustomerService } from '../customers/customer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { EnquiriesService } from './enquiries.service.js';

/**
 * Daily jobs from API spec §15. Each writes audit entries with no user.
 * - ENQ-016 (AM-07): anonymise customers with no activity for `customer_retention_months`.
 * - AM-15: clear idempotency keys older than 24 hours.
 */
@Injectable()
export class DataRetentionJobs {
  private readonly logger = new Logger(DataRetentionJobs.name);
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly customers: CustomerService,
    private readonly enquiries: EnquiriesService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    config: ConfigService<Env, true>,
  ) {
    this.enabled = config.get('NODE_ENV', { infer: true }) !== 'test';
  }

  @Cron('30 3 * * *', { name: 'data-retention', timeZone: 'UTC' })
  async scheduled(): Promise<void> {
    if (!this.enabled) return;
    const anonymised = await this.anonymiseInactiveCustomers();
    const keys = await this.enquiries.clearOldIdempotencyKeys();
    this.logger.log(`Anonymised ${anonymised} customer(s); cleared ${keys} idempotency key(s)`);
  }

  async anonymiseInactiveCustomers(now = new Date()): Promise<number> {
    const months = await this.settings.retentionMonths();
    const cutoff = new Date(now);
    cutoff.setUTCMonth(cutoff.getUTCMonth() - months);

    const due = await this.prisma.customer.findMany({
      where: {
        anonymizedAt: null,
        OR: [
          { lastActivityAt: { lt: cutoff } },
          { lastActivityAt: null, createdAt: { lt: cutoff } },
        ],
      },
      select: { id: true },
    });
    for (const { id } of due) {
      await this.prisma.$transaction(async (tx) => {
        await this.customers.anonymise(tx, id, now);
        await this.audit.record(tx, {
          userId: null,
          action: 'customer.anonymised',
          entityType: 'Customer',
          entityId: id,
          metadata: { reason: `No activity for ${months} months` },
        });
      });
    }
    return due.length;
  }
}
