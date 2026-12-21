import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { freshRate, type UsdRate } from './pricing.js';

/** The version of the privacy policy page on the website (apps/web/src/app/(public)/privacy). */
export const PRIVACY_POLICY_VERSION = '2026-12-01';

/** The line under the logo until an admin changes it: the registered name is OMO-OYE Enterprise. */
export const DEFAULT_LOGO_SUBTITLE = { text: 'Enterprise', italic: true } as const;

/** Defaults for settings the seed or an admin may not have set yet. */
const DEFAULTS = { sold_sitemap_days: 90, sold_gone_days: 180 } as const;

/** Site settings (PRD §12, SiteSetting). Super Admins edit them through AdminSettingsService. */
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The logo subtitle as saved, or the default. */
  static logoSubtitle(value: unknown): { text: string; italic: boolean } {
    const v = value as { text?: unknown; italic?: unknown } | null | undefined;
    return typeof v?.text === 'string' && v.text.trim()
      ? { text: v.text, italic: v.italic === true }
      : { ...DEFAULT_LOGO_SUBTITLE };
  }

  async all(): Promise<Record<string, unknown>> {
    const rows = await this.prisma.siteSetting.findMany();
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }

  async usdRate(): Promise<UsdRate | null> {
    const row = await this.prisma.siteSetting.findUnique({ where: { key: 'usd_rate' } });
    return freshRate(row?.value);
  }

  /** AM-07: the privacy policy version stored with each website enquiry's consent. */
  async privacyPolicyVersion(): Promise<string> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: 'privacy_policy_version' },
    });
    return typeof row?.value === 'string' ? row.value : PRIVACY_POLICY_VERSION;
  }

  /** AM-07: months of inactivity before a customer is anonymised. */
  async retentionMonths(): Promise<number> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: 'customer_retention_months' },
    });
    return typeof row?.value === 'number' && row.value > 0 ? row.value : 24;
  }

  /** AM-06: days after a sale that a vehicle stays in the sitemap, and until its page is gone. */
  async soldPeriods(): Promise<{ sitemapDays: number; goneDays: number }> {
    const settings = await this.all();
    const days = (key: keyof typeof DEFAULTS) => {
      const value = settings[key];
      return typeof value === 'number' && value > 0 ? value : DEFAULTS[key];
    };
    return { sitemapDays: days('sold_sitemap_days'), goneDays: days('sold_gone_days') };
  }

  /** GET /settings/public (API spec §11). Internal settings never leave the API. */
  async publicSettings() {
    const settings = await this.all();
    const text = (key: string) =>
      typeof settings[key] === 'string' ? (settings[key] as string) : null;
    const rate = freshRate(settings.usd_rate);
    return {
      dealershipName: text('dealership_name'),
      phone: text('dealership_phone'),
      whatsappNumber: text('whatsapp_number'),
      email: text('dealership_email'),
      address: text('dealership_address'),
      businessHours: Array.isArray(settings.business_hours) ? settings.business_hours : [],
      socialLinks: settings.social_links ?? {},
      homepageHero: settings.homepage_hero ?? null,
      aboutText: text('about_text'),
      logoSubtitle: SettingsService.logoSubtitle(settings.logo_subtitle),
      currency: 'USD',
      usdRate: rate ? { rate: rate.rate, setAt: rate.setAt.toISOString() } : null,
      privacyPolicyVersion: text('privacy_policy_version'),
    };
  }
}
