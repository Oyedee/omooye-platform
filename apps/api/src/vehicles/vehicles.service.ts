import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import type { FieldError } from '../common/http/api-response.js';
import { conflict, notFound, validationFailed } from '../common/http/errors.js';
import { ListingStatus, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVehicleDto } from './dto/create-vehicle.dto.js';
import type { ListVehiclesQuery } from './dto/list-vehicles.query.js';
import type { UpdateVehicleDto } from './dto/update-vehicle.dto.js';
import { buildVehicleSlug } from './vehicle-identifiers.js';
import { VehiclesRepository } from './vehicles.repository.js';

type VehicleFields = Omit<CreateVehicleDto, 'price' | 'mileage'>;

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesRepository,
    private readonly audit: AuditService,
  ) {}

  /** VEH-002, VEH-011, VEH-012, VEH-015, VEH-020. */
  async create(dto: CreateVehicleDto, actor: Actor) {
    const catalogue = await this.checkCatalogue(dto);

    return this.prisma.$transaction(async (tx) => {
      const stockNumber = await this.vehicles.nextStockNumber(tx);
      const { price, mileage, ...fields } = dto;
      const vehicle = await this.vehicles.create(
        {
          ...fields,
          price: String(price),
          mileage: mileage === undefined ? undefined : BigInt(mileage),
          stockNumber,
          slug: buildVehicleSlug({
            year: dto.year,
            make: catalogue.makeName,
            model: catalogue.modelName,
            stockNumber,
          }),
          currency: 'USD',
          createdById: actor.user.id,
          updatedById: actor.user.id,
        },
        tx,
      );
      await this.audit.record(tx, {
        userId: actor.user.id,
        action: 'vehicle.created',
        entityType: 'Vehicle',
        entityId: vehicle.id,
        metadata: { stockNumber, title: vehicle.title },
        ipAddress: actor.ipAddress,
      });
      return vehicle;
    });
  }

  /** VEH-003. The slug and stock number never change. Archived vehicles must be restored first. */
  async update(id: string, dto: UpdateVehicleDto, actor: Actor) {
    const existing = await this.getOrThrow(id);
    if (existing.listingStatus === ListingStatus.ARCHIVED) {
      throw conflict('Restore this vehicle before editing it');
    }
    // BR-016: a published vehicle can't lose its VIN.
    if (existing.listingStatus === ListingStatus.PUBLISHED && 'vin' in dto && !dto.vin) {
      throw validationFailed([
        { field: 'vin', message: 'A published vehicle needs a VIN or chassis number' },
      ]);
    }

    if (dto.makeId || dto.modelId || dto.categoryId) {
      await this.checkCatalogue({
        makeId: dto.makeId ?? existing.makeId,
        modelId: dto.modelId ?? existing.modelId,
        categoryId: dto.categoryId ?? existing.categoryId,
      });
    }

    const { price, mileage, ...fields } = dto;
    const data: Prisma.VehicleUncheckedUpdateInput = {
      ...(fields satisfies Partial<VehicleFields>),
      ...(price !== undefined && { price: String(price) }),
      // null clears the mileage; a number replaces it.
      ...(mileage !== undefined && { mileage: mileage === null ? null : BigInt(mileage) }),
      updatedById: actor.user.id,
    };
    const changed = Object.keys(dto);

    return this.prisma.$transaction(async (tx) => {
      const vehicle = await this.vehicles.update(id, data, tx);
      await this.audit.record(tx, {
        userId: actor.user.id,
        action: 'vehicle.updated',
        entityType: 'Vehicle',
        entityId: id,
        metadata: { stockNumber: vehicle.stockNumber, changed },
        ipAddress: actor.ipAddress,
      });
      return vehicle;
    });
  }

  /** VEH-004 */
  async getOrThrow(id: string) {
    const vehicle = await this.vehicles.findById(id);
    if (!vehicle) {
      throw notFound('Vehicle not found');
    }
    return vehicle;
  }

  /** VEH-005, admin side: every listing status, newest first. */
  list(query: ListVehiclesQuery) {
    const where: Prisma.VehicleWhereInput = {
      listingStatus: query.listingStatus,
      availabilityStatus: query.availabilityStatus,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { stockNumber: { contains: query.search, mode: 'insensitive' } },
          { vin: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    return this.vehicles.list(where, query.page, query.limit);
  }

  /** BR-008, BR-009, BR-021: make, model and category exist, are active, and the model fits the make. */
  async checkCatalogue(ids: { makeId: string; modelId: string; categoryId: string }) {
    const { make, model, category } = await this.vehicles.findCatalogue(ids);
    const errors: FieldError[] = [];
    if (!make?.isActive) errors.push({ field: 'makeId', message: 'Make not found' });
    if (!model?.isActive) {
      errors.push({ field: 'modelId', message: 'Model not found' });
    } else if (model.makeId !== ids.makeId) {
      errors.push({ field: 'modelId', message: 'Model does not belong to the selected make' });
    }
    if (!category?.isActive) errors.push({ field: 'categoryId', message: 'Category not found' });
    if (errors.length || !make || !model) throw validationFailed(errors);
    return { makeName: make.name, modelName: model.name };
  }
}
