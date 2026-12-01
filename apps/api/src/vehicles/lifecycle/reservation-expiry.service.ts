import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { AuditService } from '../../audit/audit.service.js';
import type { Env } from '../../config/env.js';
import { AdminRole, AvailabilityStatus } from '../../generated/prisma/client.js';
import { MailService } from '../../mail/mail.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

interface Expired {
  id: string;
  stockNumber: string;
  title: string;
  reservedUntil: Date;
}

/**
 * VEH-018, BR-019: every 15 minutes, vehicles past `reserved_until` go back to available
 * and the Inventory Managers get an email (Super Admins if there are none). The audit entry
 * has no user (API spec §15). Safe to run on several instances: each vehicle is released by
 * a conditional update, so only one run claims it.
 */
@Injectable()
export class ReservationExpiryService {
  private readonly logger = new Logger(ReservationExpiryService.name);
  private readonly dashboardUrl: string;
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.dashboardUrl = new URL(
      '/admin/vehicles/',
      config.get('FRONTEND_URL', { infer: true }),
    ).href;
    this.enabled = config.get('NODE_ENV', { infer: true }) !== 'test';
  }

  @Cron('*/15 * * * *', { name: 'reservation-expiry' })
  async scheduled(): Promise<void> {
    if (!this.enabled) return;
    const released = await this.expireReservations();
    if (released.length) this.logger.log(`Released ${released.length} expired reservation(s)`);
  }

  async expireReservations(now = new Date()): Promise<Expired[]> {
    const due = await this.prisma.vehicle.findMany({
      where: { availabilityStatus: AvailabilityStatus.RESERVED, reservedUntil: { lte: now } },
      select: { id: true, stockNumber: true, title: true, reservedUntil: true },
    });

    const released: Expired[] = [];
    for (const vehicle of due) {
      const claimed = await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.vehicle.updateMany({
          where: {
            id: vehicle.id,
            availabilityStatus: AvailabilityStatus.RESERVED,
            reservedUntil: { lte: now },
          },
          data: { availabilityStatus: AvailabilityStatus.AVAILABLE, reservedUntil: null },
        });
        if (count === 0) return false;
        await this.audit.record(tx, {
          userId: null,
          action: 'vehicle.reservation_expired',
          entityType: 'Vehicle',
          entityId: vehicle.id,
          metadata: {
            stockNumber: vehicle.stockNumber,
            reservedUntil: vehicle.reservedUntil!.toISOString(),
          },
        });
        return true;
      });
      if (claimed) released.push({ ...vehicle, reservedUntil: vehicle.reservedUntil! });
    }

    if (released.length) await this.notify(released);
    return released;
  }

  private async notify(released: Expired[]): Promise<void> {
    const to = await this.recipients();
    const lines = released.map(
      (v) => `- ${v.title} (${v.stockNumber}): ${this.dashboardUrl}${v.id}`,
    );
    await this.mail.send({
      to,
      subject:
        released.length === 1
          ? `Reservation ended: ${released[0]!.title} (${released[0]!.stockNumber})`
          : `${released.length} reservations ended`,
      text: [
        'These reservations passed their end date, so the vehicles are available again:',
        '',
        ...lines,
        '',
        'Reserve them again from the dashboard if the customer still needs more time.',
      ].join('\n'),
    });
  }

  private async recipients(): Promise<string[]> {
    for (const role of [AdminRole.INVENTORY_MANAGER, AdminRole.SUPER_ADMIN]) {
      const users = await this.prisma.adminUser.findMany({
        where: { role, isActive: true },
        select: { email: true },
      });
      if (users.length) return users.map((u) => u.email);
    }
    return [];
  }
}
