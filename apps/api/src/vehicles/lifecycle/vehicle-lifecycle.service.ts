import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service.js';
import type { Actor } from '../../common/actor.js';
import type { FieldError } from '../../common/http/api-response.js';
import { conflict, ruleBroken, validationFailed } from '../../common/http/errors.js';
import { AvailabilityStatus, ListingStatus, type Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ChangeAvailabilityDto } from '../dto/change-availability.dto.js';
import { VehiclesRepository } from '../vehicles.repository.js';
import { VehiclesService } from '../vehicles.service.js';
import { availabilityChange, canMakeChange, MAX_RESERVATION_DAYS } from './availability.js';
import { publishProblems, publishWarnings } from './publish-check.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE = 'This vehicle was changed by someone else. Reload and try again.';

/**
 * Publishing, archiving, featuring and availability (VEH-007 to VEH-010, VEH-018, VEH-019).
 * Every change is a conditional update on the state the caller saw, so two admins acting at
 * once get a 409 instead of overwriting each other, and the audit entry commits with it.
 */
@Injectable()
export class VehicleLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesRepository,
    private readonly vehicleService: VehiclesService,
    private readonly audit: AuditService,
  ) {}

  /** VEH-007, VEH-015: publish after the checks in API spec §13; warn below 8 photos. */
  async publish(id: string, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus === ListingStatus.ARCHIVED) {
      throw conflict('Restore this vehicle before publishing it');
    }
    if (vehicle.listingStatus === ListingStatus.PUBLISHED) {
      throw conflict('This vehicle is already published');
    }

    await this.vehicleService.checkCatalogue(vehicle);
    const problems = publishProblems(vehicle);
    if (problems.length) throw validationFailed(problems, 'This vehicle is not ready to publish');

    const updated = await this.transition(
      vehicle.id,
      { listingStatus: vehicle.listingStatus },
      { listingStatus: ListingStatus.PUBLISHED, publishedAt: vehicle.publishedAt ?? new Date() },
      actor,
      'vehicle.published',
    );
    return { vehicle: updated, warnings: publishWarnings(updated) };
  }

  /** VEH-007: take a published vehicle off the website. It stops being featured. */
  async unpublish(id: string, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus !== ListingStatus.PUBLISHED) {
      throw conflict('Only a published vehicle can be unpublished');
    }
    return this.transition(
      id,
      { listingStatus: ListingStatus.PUBLISHED },
      { listingStatus: ListingStatus.UNPUBLISHED, isFeatured: false },
      actor,
      'vehicle.unpublished',
    );
  }

  /** VEH-008: archive keeps availability, so a sold car stays recorded as sold (AM-12). */
  async archive(id: string, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus === ListingStatus.ARCHIVED) {
      throw conflict('This vehicle is already archived');
    }
    return this.transition(
      id,
      { listingStatus: vehicle.listingStatus },
      { listingStatus: ListingStatus.ARCHIVED, archivedAt: new Date(), isFeatured: false },
      actor,
      'vehicle.archived',
    );
  }

  /** VEH-008: an archived vehicle comes back unpublished, for review before republishing. */
  async restore(id: string, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus !== ListingStatus.ARCHIVED) {
      throw conflict('Only an archived vehicle can be restored');
    }
    return this.transition(
      id,
      { listingStatus: ListingStatus.ARCHIVED },
      { listingStatus: ListingStatus.UNPUBLISHED, archivedAt: null },
      actor,
      'vehicle.restored',
    );
  }

  /** VEH-010: only published, unsold vehicles can be featured (BR-006). */
  async setFeatured(id: string, isFeatured: boolean, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (isFeatured) {
      if (vehicle.listingStatus !== ListingStatus.PUBLISHED) {
        throw ruleBroken('Only a published vehicle can be featured');
      }
      if (vehicle.availabilityStatus === AvailabilityStatus.SOLD) {
        throw ruleBroken('A sold vehicle cannot be featured');
      }
    }
    if (vehicle.isFeatured === isFeatured) return vehicle;
    return this.transition(
      id,
      {
        listingStatus: vehicle.listingStatus,
        availabilityStatus: vehicle.availabilityStatus,
        isFeatured: vehicle.isFeatured,
      },
      { isFeatured },
      actor,
      isFeatured ? 'vehicle.featured' : 'vehicle.unfeatured',
    );
  }

  /** VEH-009, VEH-018, VEH-019: reserve, release, sell or reverse a sale (API spec §14). */
  async changeAvailability(id: string, dto: ChangeAvailabilityDto, actor: Actor) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus === ListingStatus.ARCHIVED) {
      throw conflict('Restore this vehicle before changing its availability');
    }

    const from = vehicle.availabilityStatus;
    const change = availabilityChange(from, dto.availabilityStatus);
    if (!change) {
      throw ruleBroken(
        `A ${from.toLowerCase()} vehicle can't be marked ${dto.availabilityStatus.toLowerCase()}`,
      );
    }
    if (!canMakeChange(change, actor.user.role)) {
      throw new ForbiddenException({
        success: false,
        message:
          change === 'reverseSale'
            ? 'Only a Super Administrator can reverse a sale'
            : 'You do not have permission to do this',
      });
    }

    const errors: FieldError[] = [];
    const unexpected = (field: keyof ChangeAvailabilityDto, allowed: boolean) => {
      if (!allowed && dto[field] !== undefined) {
        errors.push({ field, message: `${field} does not apply to this change` });
      }
    };
    unexpected('reservedUntil', change === 'reserve');
    unexpected('soldAt', change === 'sell');
    unexpected('soldEnquiryId', change === 'sell');
    unexpected('reason', change === 'reverseSale');

    const now = new Date();
    let data: Prisma.VehicleUncheckedUpdateInput;
    let metadata: Record<string, string | null> = {};

    switch (change) {
      case 'reserve': {
        const until = dto.reservedUntil;
        if (!until) {
          errors.push({ field: 'reservedUntil', message: 'Set when the reservation ends' });
        } else if (until <= now) {
          errors.push({ field: 'reservedUntil', message: 'Reservation must end in the future' });
        } else if (until.getTime() - now.getTime() > MAX_RESERVATION_DAYS * DAY_MS) {
          errors.push({
            field: 'reservedUntil',
            message: `A reservation can last at most ${MAX_RESERVATION_DAYS} days`,
          });
        }
        data = { availabilityStatus: AvailabilityStatus.RESERVED, reservedUntil: until };
        metadata = { reservedUntil: until?.toISOString() ?? null };
        break;
      }
      case 'release':
        data = { availabilityStatus: AvailabilityStatus.AVAILABLE, reservedUntil: null };
        break;
      case 'sell': {
        const soldAt = dto.soldAt ?? now;
        if (soldAt.getTime() > now.getTime() + 60_000) {
          errors.push({ field: 'soldAt', message: 'Sale date cannot be in the future' });
        }
        if (dto.soldEnquiryId) {
          const enquiry = await this.prisma.enquiry.findUnique({
            where: { id: dto.soldEnquiryId },
            select: { vehicleId: true },
          });
          if (enquiry?.vehicleId !== id) {
            errors.push({ field: 'soldEnquiryId', message: 'Enquiry not found for this vehicle' });
          }
        }
        data = {
          availabilityStatus: AvailabilityStatus.SOLD,
          soldAt,
          soldEnquiryId: dto.soldEnquiryId ?? null,
          reservedUntil: null,
          isFeatured: false,
        };
        metadata = { soldAt: soldAt.toISOString(), soldEnquiryId: dto.soldEnquiryId ?? null };
        break;
      }
      case 'reverseSale':
        if (!dto.reason) {
          errors.push({ field: 'reason', message: 'Give a reason for reversing the sale' });
        }
        data = {
          availabilityStatus: AvailabilityStatus.AVAILABLE,
          soldAt: null,
          soldEnquiryId: null,
        };
        metadata = {
          reason: dto.reason ?? null,
          previousSoldAt: vehicle.soldAt?.toISOString() ?? null,
        };
        break;
    }
    if (errors.length) throw validationFailed(errors);

    const actions = {
      reserve: 'vehicle.reserved',
      release: 'vehicle.reservation_released',
      sell: 'vehicle.sold',
      reverseSale: 'vehicle.sale_reversed',
    } as const;
    return this.transition(
      id,
      { availabilityStatus: from, listingStatus: { not: ListingStatus.ARCHIVED } },
      data,
      actor,
      actions[change],
      metadata,
    );
  }

  /**
   * Applies `data` only if the vehicle still matches `expected`, writes the audit entry in
   * the same transaction, and returns the updated vehicle. 409 if the state moved on.
   */
  private transition(
    id: string,
    expected: Prisma.VehicleWhereInput,
    data: Prisma.VehicleUncheckedUpdateInput,
    actor: Actor,
    action: string,
    metadata: Record<string, string | null> = {},
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.vehicle.updateMany({
        where: { id, ...expected },
        data: { ...data, updatedById: actor.user.id },
      });
      if (count === 0) throw conflict(STALE);
      const vehicle = await this.vehicles.findById(id, tx);
      if (!vehicle) throw conflict(STALE);
      await this.audit.record(tx, {
        userId: actor.user.id,
        action,
        entityType: 'Vehicle',
        entityId: id,
        metadata: { stockNumber: vehicle.stockNumber, ...metadata },
        ipAddress: actor.ipAddress,
      });
      return vehicle;
    });
  }
}
