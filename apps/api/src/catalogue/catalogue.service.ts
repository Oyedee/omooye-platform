import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { notFound, validationFailed } from '../common/http/errors.js';
import { AvailabilityStatus, ListingStatus, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { slugify } from '../vehicles/vehicle-identifiers.js';
import type {
  CreateCategoryDto,
  CreateMakeDto,
  CreateModelDto,
  UpdateCategoryDto,
  UpdateMakeDto,
  UpdateModelDto,
} from './dto/catalogue.dto.js';

/** Vehicles a visitor can see: published and not sold (API spec §3). */
const publicVehicles = {
  where: {
    listingStatus: ListingStatus.PUBLISHED,
    availabilityStatus: { in: [AvailabilityStatus.AVAILABLE, AvailabilityStatus.RESERVED] },
  },
} satisfies Prisma.VehicleCategoryCountOutputTypeCountVehiclesArgs;

/**
 * Categories, makes and models (VEH-013, VEH-014). Slugs appear in public URLs, so they're
 * set from the name once and only change when an admin sends a new one. Categories and
 * makes are deactivated, never deleted, so vehicles keep their history.
 */
@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // Public reads: active entries only, with a count of vehicles on sale.

  publicCategories() {
    return this.prisma.vehicleCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        _count: { select: { vehicles: publicVehicles } },
      },
    });
  }

  async publicCategory(slug: string) {
    const category = await this.prisma.vehicleCategory.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        _count: { select: { vehicles: publicVehicles } },
      },
    });
    if (!category) throw notFound('Category not found');
    return category;
  }

  publicMakes() {
    return this.prisma.vehicleMake.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        _count: { select: { vehicles: publicVehicles } },
      },
    });
  }

  async publicMake(slug: string) {
    const make = await this.prisma.vehicleMake.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        models: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, slug: true },
        },
      },
    });
    if (!make) throw notFound('Make not found');
    return make;
  }

  async publicModels(makeId: string) {
    const make = await this.prisma.vehicleMake.findFirst({
      where: { id: makeId, isActive: true },
      select: {
        models: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, slug: true },
        },
      },
    });
    if (!make) throw notFound('Make not found');
    return make.models;
  }

  // Admin reads: everything, including inactive entries and total vehicle counts.

  adminCategories() {
    return this.prisma.vehicleCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { vehicles: true } } },
    });
  }

  adminMakes() {
    return this.prisma.vehicleMake.findMany({
      orderBy: { name: 'asc' },
      include: {
        models: { orderBy: { name: 'asc' }, include: { _count: { select: { vehicles: true } } } },
        _count: { select: { vehicles: true } },
      },
    });
  }

  // Admin writes. Duplicate names or slugs surface as 409 from the exception filter.

  createCategory(dto: CreateCategoryDto, actor: Actor) {
    const slug = this.slugFor(dto);
    return this.write(actor, 'category.created', 'VehicleCategory', (tx) =>
      tx.vehicleCategory.create({ data: { ...dto, slug } }),
    );
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, actor: Actor) {
    await this.existsOrThrow('vehicleCategory', id, 'Category not found');
    return this.write(
      actor,
      'category.updated',
      'VehicleCategory',
      (tx) => tx.vehicleCategory.update({ where: { id }, data: dto }),
      { changed: Object.keys(dto) },
    );
  }

  async deactivateCategory(id: string, actor: Actor) {
    await this.existsOrThrow('vehicleCategory', id, 'Category not found');
    await this.write(actor, 'category.deactivated', 'VehicleCategory', (tx) =>
      tx.vehicleCategory.update({ where: { id }, data: { isActive: false } }),
    );
  }

  createMake(dto: CreateMakeDto, actor: Actor) {
    const slug = this.slugFor(dto);
    return this.write(actor, 'make.created', 'VehicleMake', (tx) =>
      tx.vehicleMake.create({ data: { ...dto, slug } }),
    );
  }

  async updateMake(id: string, dto: UpdateMakeDto, actor: Actor) {
    await this.existsOrThrow('vehicleMake', id, 'Make not found');
    return this.write(
      actor,
      'make.updated',
      'VehicleMake',
      (tx) => tx.vehicleMake.update({ where: { id }, data: dto }),
      { changed: Object.keys(dto) },
    );
  }

  async createModel(dto: CreateModelDto, actor: Actor) {
    const make = await this.prisma.vehicleMake.findUnique({ where: { id: dto.makeId } });
    if (!make) throw validationFailed([{ field: 'makeId', message: 'Make not found' }]);
    const slug = this.slugFor(dto);
    return this.write(actor, 'model.created', 'VehicleModel', (tx) =>
      tx.vehicleModel.create({ data: { ...dto, slug } }),
    );
  }

  async updateModel(id: string, dto: UpdateModelDto, actor: Actor) {
    await this.existsOrThrow('vehicleModel', id, 'Model not found');
    return this.write(
      actor,
      'model.updated',
      'VehicleModel',
      (tx) => tx.vehicleModel.update({ where: { id }, data: dto }),
      { changed: Object.keys(dto) },
    );
  }

  private slugFor(dto: { name: string; slug?: string }): string {
    const slug = dto.slug ?? slugify(dto.name);
    if (!slug) throw validationFailed([{ field: 'name', message: 'Name needs letters or digits' }]);
    return slug;
  }

  private async existsOrThrow(
    table: 'vehicleCategory' | 'vehicleMake' | 'vehicleModel',
    id: string,
    message: string,
  ) {
    const delegate = this.prisma[table] as unknown as {
      count(args: { where: { id: string } }): Promise<number>;
    };
    if ((await delegate.count({ where: { id } })) === 0) throw notFound(message);
  }

  private write<T extends { id: string; name: string }>(
    actor: Actor,
    action: string,
    entityType: string,
    change: (tx: Prisma.TransactionClient) => Promise<T>,
    metadata: Record<string, Prisma.InputJsonValue> = {},
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const record = await change(tx);
      await this.audit.record(tx, {
        userId: actor.user.id,
        action,
        entityType,
        entityId: record.id,
        metadata: { name: record.name, ...metadata },
        ipAddress: actor.ipAddress,
      });
      return record;
    });
  }
}
