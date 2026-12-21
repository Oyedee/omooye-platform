import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { validationFailed } from '../common/http/errors.js';
import { normalisePhone } from '../common/phone/phone.js';
import type { Env } from '../config/env.js';
import { AdminRole, type Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { RATE_MAX_AGE_MS } from './pricing.js';
import { PRIVACY_POLICY_VERSION, SettingsService } from './settings.service.js';

/** Form field → `site_settings` key. */
const KEYS = {
  dealershipName: 'dealership_name',
  phone: 'dealership_phone',
  whatsappNumber: 'whatsapp_number',
  email: 'dealership_email',
  address: 'dealership_address',
  businessHours: 'business_hours',
  socialLinks: 'social_links',
  homepageHero: 'homepage_hero',
  aboutText: 'about_text',
  logoSubtitle: 'logo_subtitle',
  customerRetentionMonths: 'customer_retention_months',
  soldSitemapDays: 'sold_sitemap_days',
  soldGoneDays: 'sold_gone_days',
} as const satisfies Partial<Record<keyof UpdateSettingsDto, string>>;

const NOTIFIED_KEY = 'usd_rate_stale_notified';

export interface RateStatus {
  rate: number | null;
  setAt: string | null;
  setBy: { id: string; name: string } | null;
  /** True when NGN equivalents are hidden: no rate, or one older than 7 days (BR-023). */
  stale: boolean;
}

/** Dealership settings for Super Admins (API spec §11, CMS-001 to CMS-008). */
@Injectable()
export class AdminSettingsService {
  private readonly logger = new Logger(AdminSettingsService.name);
  private readonly jobsEnabled: boolean;
  private readonly dashboardUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.jobsEnabled = config.get('NODE_ENV', { infer: true }) !== 'test';
    this.dashboardUrl = new URL(
      '/admin/settings',
      config.get('FRONTEND_URL', { infer: true }),
    ).href;
  }

  /** GET /admin/settings: everything, in the form's shape. */
  async get() {
    const all = await this.settings.all();
    const value = <T>(key: string, fallback: T) => (all[key] ?? fallback) as T;
    return {
      dealershipName: value<string | null>('dealership_name', null),
      phone: value<string | null>('dealership_phone', null),
      whatsappNumber: value<string | null>('whatsapp_number', null),
      email: value<string | null>('dealership_email', null),
      address: value<string | null>('dealership_address', null),
      businessHours: value<{ label: string; hours: string }[]>('business_hours', []),
      socialLinks: value<Record<string, string>>('social_links', {}),
      homepageHero: value<{ headline: string; subheadline?: string } | null>('homepage_hero', null),
      aboutText: value<string | null>('about_text', null),
      logoSubtitle: SettingsService.logoSubtitle(all.logo_subtitle),
      customerRetentionMonths: value<number>('customer_retention_months', 24),
      soldSitemapDays: value<number>('sold_sitemap_days', 90),
      soldGoneDays: value<number>('sold_gone_days', 180),
      privacyPolicyVersion: value<string>('privacy_policy_version', PRIVACY_POLICY_VERSION),
      usdRate: await this.rateStatus(),
    };
  }

  /** CMS-008: the rate, who set it and whether it's stale. Any admin may read it. */
  async rateStatus(now = new Date()): Promise<RateStatus> {
    const row = await this.prisma.siteSetting.findUnique({ where: { key: 'usd_rate' } });
    const value = row?.value as { rate?: number; setAt?: string; setById?: string } | null;
    if (!value?.rate || !value.setAt) return { rate: null, setAt: null, setBy: null, stale: true };
    const setBy = value.setById
      ? await this.prisma.adminUser.findUnique({
          where: { id: value.setById },
          select: { id: true, name: true },
        })
      : null;
    return {
      rate: value.rate,
      setAt: value.setAt,
      setBy,
      stale: now.getTime() - new Date(value.setAt).getTime() > RATE_MAX_AGE_MS,
    };
  }

  /**
   * PATCH /admin/settings. Each changed key is saved with who changed it; one audit entry lists
   * the keys, and a rate change gets its own entry with the old and new rate (AM-18).
   */
  async update(dto: UpdateSettingsDto, actor: Actor) {
    const errors: { field: string; message: string }[] = [];
    const values: Record<string, Prisma.InputJsonValue | null> = {};

    for (const [field, key] of Object.entries(KEYS) as [keyof typeof KEYS, string][]) {
      const value = dto[field];
      if (value === undefined) continue;
      // A blank text field clears the setting, like null.
      values[key] = value === '' ? null : (value as Prisma.InputJsonValue | null);
    }
    if (dto.phone !== undefined && !normalisePhone(dto.phone)) {
      errors.push({ field: 'phone', message: 'Enter a phone number with its country code' });
    }
    if (dto.whatsappNumber) {
      const e164 = normalisePhone(dto.whatsappNumber);
      if (!e164)
        errors.push({
          field: 'whatsappNumber',
          message: 'Enter a WhatsApp number with its country code',
        });
      else values.whatsapp_number = e164;
    }
    if (dto.socialLinks) {
      // Keep only the links that are filled in.
      values.social_links = Object.fromEntries(
        Object.entries(dto.socialLinks).filter(([, url]) => url),
      );
    }
    const current = await this.settings.soldPeriods();
    const sitemapDays = dto.soldSitemapDays ?? current.sitemapDays;
    const goneDays = dto.soldGoneDays ?? current.goneDays;
    if (goneDays <= sitemapDays) {
      errors.push({
        field: 'soldGoneDays',
        message: 'A sold page must stay up longer than it stays in the sitemap',
      });
    }
    if (errors.length) throw validationFailed(errors);

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(values)) {
        if (value === null) {
          await tx.siteSetting.deleteMany({ where: { key } });
        } else {
          await tx.siteSetting.upsert({
            where: { key },
            update: { value, updatedById: actor.user.id },
            create: { key, value, updatedById: actor.user.id },
          });
        }
      }
      if (Object.keys(values).length) {
        await this.audit.record(tx, {
          userId: actor.user.id,
          action: 'settings.updated',
          entityType: 'SiteSetting',
          metadata: { changed: Object.keys(values) },
          ipAddress: actor.ipAddress,
        });
      }
      if (dto.usdRate !== undefined) {
        const previous = await tx.siteSetting.findUnique({ where: { key: 'usd_rate' } });
        const rate = { rate: dto.usdRate, setAt: now.toISOString(), setById: actor.user.id };
        await tx.siteSetting.upsert({
          where: { key: 'usd_rate' },
          update: { value: rate, updatedById: actor.user.id },
          create: { key: 'usd_rate', value: rate, updatedById: actor.user.id },
        });
        await tx.siteSetting.deleteMany({ where: { key: NOTIFIED_KEY } });
        await this.audit.record(tx, {
          userId: actor.user.id,
          action: 'settings.usd_rate_changed',
          entityType: 'SiteSetting',
          metadata: {
            from: (previous?.value as { rate?: number } | null)?.rate ?? null,
            to: dto.usdRate,
          },
          ipAddress: actor.ipAddress,
        });
      }
    });
    return this.get();
  }

  /** Every rate set, newest first, from the audit log. */
  async rateHistory() {
    const entries = await this.prisma.auditLog.findMany({
      where: { action: 'settings.usd_rate_changed' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { metadata: true, createdAt: true, user: { select: { id: true, name: true } } },
    });
    return entries.map((e) => ({
      rate: (e.metadata as { to?: number } | null)?.to ?? null,
      setAt: e.createdAt,
      setBy: e.user,
    }));
  }

  /**
   * Daily (API spec §15): once the rate passes 7 days, NGN prices disappear from the website.
   * Super Admins get one email per stale rate, and the dashboard shows a warning meanwhile.
   */
  @Cron('0 7 * * *', { name: 'usd-rate-check', timeZone: 'Africa/Lagos' })
  async scheduled(): Promise<void> {
    if (!this.jobsEnabled) return;
    if (await this.checkStaleRate()) this.logger.log('USD rate is stale; Super Admins notified');
  }

  async checkStaleRate(now = new Date()): Promise<boolean> {
    const status = await this.rateStatus(now);
    if (!status.stale || !status.setAt) return false;
    const notified = await this.prisma.siteSetting.findUnique({ where: { key: NOTIFIED_KEY } });
    if (notified?.value === status.setAt) return false;

    const admins = await this.prisma.adminUser.findMany({
      where: { role: AdminRole.SUPER_ADMIN, isActive: true },
      select: { email: true },
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.siteSetting.upsert({
        where: { key: NOTIFIED_KEY },
        update: { value: status.setAt! },
        create: { key: NOTIFIED_KEY, value: status.setAt! },
      });
      await this.audit.record(tx, {
        userId: null,
        action: 'settings.usd_rate_stale',
        entityType: 'SiteSetting',
        metadata: { rate: status.rate, setAt: status.setAt },
      });
    });
    await this.mail.send({
      to: admins.map((a) => a.email),
      subject: 'Naira prices are hidden: update the exchange rate',
      text: [
        `The NGN-per-USD rate (${status.rate}) was set on ${status.setAt.slice(0, 10)}, more than 7 days ago.`,
        'The website now shows US dollar prices only.',
        '',
        `Set today's rate here: ${this.dashboardUrl}`,
      ].join('\n'),
    });
    return true;
  }
}
