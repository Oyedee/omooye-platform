import { GoneException, Injectable } from '@nestjs/common';
import { notFound } from '../../common/http/errors.js';
import {
  AvailabilityStatus,
  ListingStatus,
  MileageUnit,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { KM_PER_MILE } from '../../settings/pricing.js';
import { SettingsService } from '../../settings/settings.service.js';
import type { PublicVehiclesQuery } from './dto/public-vehicles.query.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** On sale: published and available or reserved (BR-003, BR-006). */
export const ON_SALE = {
  listingStatus: ListingStatus.PUBLISHED,
  availabilityStatus: { in: [AvailabilityStatus.AVAILABLE, AvailabilityStatus.RESERVED] },
} satisfies Prisma.VehicleWhereInput;

const catalogueSelect = { select: { name: true, slug: true } } as const;

export const publicCardInclude = {
  make: catalogueSelect,
  model: catalogueSelect,
  category: catalogueSelect,
  images: { where: { isPrimary: true }, take: 1 },
} satisfies Prisma.VehicleInclude;

export const publicDetailInclude = {
  make: catalogueSelect,
  model: catalogueSelect,
  category: catalogueSelect,
  // Primary first, then the admin's order (FR-004).
  images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
} satisfies Prisma.VehicleInclude;

export type PublicCardRecord = Prisma.VehicleGetPayload<{ include: typeof publicCardInclude }>;
export type PublicDetailRecord = Prisma.VehicleGetPayload<{ include: typeof publicDetailInclude }>;

const ORDER: Record<PublicVehiclesQuery['sort'], Prisma.VehicleOrderByWithRelationInput[]> = {
  newest: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
  price_asc: [{ price: 'asc' }, { publishedAt: 'desc' }],
  price_desc: [{ price: 'desc' }, { publishedAt: 'desc' }],
  year_desc: [{ year: 'desc' }, { publishedAt: 'desc' }],
};

/** The public vehicle API (API spec §3, VEH-005, VEH-006, VEH-016, VEH-017). */
@Injectable()
export class PublicVehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async browse(query: PublicVehiclesQuery) {
    const where = await this.filters(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vehicle.findMany({
        where,
        include: publicCardInclude,
        orderBy: ORDER[query.sort],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.vehicle.count({ where }),
    ]);
    return { items, total };
  }

  /** Featured, never sold (BR-006). */
  featured(limit = 8) {
    return this.prisma.vehicle.findMany({
      where: { ...ON_SALE, isFeatured: true },
      include: publicCardInclude,
      orderBy: ORDER.newest,
      take: limit,
    });
  }

  recent(limit = 8) {
    return this.prisma.vehicle.findMany({
      where: ON_SALE,
      include: publicCardInclude,
      orderBy: ORDER.newest,
      take: limit,
    });
  }

  /**
   * A published vehicle by slug, sold ones included (AM-06). Drafts, unpublished and
   * archived vehicles are 404; a sale older than `sold_gone_days` is 410.
   */
  async bySlug(slug: string, now = new Date()): Promise<PublicDetailRecord> {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { slug, listingStatus: ListingStatus.PUBLISHED },
      include: publicDetailInclude,
    });
    if (!vehicle) throw notFound('Vehicle not found');

    if (vehicle.availabilityStatus === AvailabilityStatus.SOLD) {
      const { goneDays } = await this.settings.soldPeriods();
      const soldAt = vehicle.soldAt ?? vehicle.updatedAt;
      if (now.getTime() - soldAt.getTime() > goneDays * DAY_MS) {
        throw new GoneException({
          success: false,
          message: 'This vehicle was sold and its page has been removed',
        });
      }
    }
    return vehicle;
  }

  /**
   * Up to `limit` vehicles on sale like this one: same category, the same make first, then
   * the closest price. Small inventories make sorting a short candidate list in code fine.
   */
  async similar(id: string, limit = 4) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id, listingStatus: ListingStatus.PUBLISHED },
      select: { id: true, categoryId: true, makeId: true, price: true },
    });
    if (!vehicle) throw notFound('Vehicle not found');

    const candidates = await this.prisma.vehicle.findMany({
      where: {
        ...ON_SALE,
        id: { not: id },
        OR: [{ categoryId: vehicle.categoryId }, { makeId: vehicle.makeId }],
      },
      include: publicCardInclude,
      orderBy: ORDER.newest,
      take: 40,
    });
    const price = vehicle.price.toNumber();
    const score = (c: (typeof candidates)[number]) =>
      (c.makeId === vehicle.makeId ? 0 : 1) * 1e12 + Math.abs(c.price.toNumber() - price);
    return candidates.sort((a, b) => score(a) - score(b)).slice(0, limit);
  }

  /**
   * WEB-011, AM-06: slugs for the sitemap. Sold vehicles stay for `sold_sitemap_days`.
   */
  async sitemap(now = new Date()) {
    const { sitemapDays } = await this.settings.soldPeriods();
    const cutoff = new Date(now.getTime() - sitemapDays * DAY_MS);
    return this.prisma.vehicle.findMany({
      where: {
        listingStatus: ListingStatus.PUBLISHED,
        OR: [
          { availabilityStatus: { not: AvailabilityStatus.SOLD } },
          { availabilityStatus: AvailabilityStatus.SOLD, soldAt: { gte: cutoff } },
        ],
      },
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: 'desc' },
    });
  }

  private async filters(q: PublicVehiclesQuery): Promise<Prisma.VehicleWhereInput> {
    const and: Prisma.VehicleWhereInput[] = [ON_SALE];

    if (q.search) {
      // Full-text match on title and description (the GIN index), or a partial title or
      // stock-number match so "cam" finds a Camry.
      const ids = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM vehicles
        WHERE to_tsvector('english', title || ' ' || description)
              @@ websearch_to_tsquery('english', ${q.search})`;
      and.push({
        OR: [
          { id: { in: ids.map((row) => row.id) } },
          { title: { contains: q.search, mode: 'insensitive' } },
          { stockNumber: { equals: q.search, mode: 'insensitive' } },
        ],
      });
    }
    if (q.category) and.push({ category: { slug: q.category, isActive: true } });
    if (q.make) and.push({ make: { slug: q.make } });
    if (q.model) and.push({ model: { slug: q.model } });
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      and.push({
        price: {
          ...(q.minPrice !== undefined && { gte: new Prisma.Decimal(q.minPrice) }),
          ...(q.maxPrice !== undefined && { lte: new Prisma.Decimal(q.maxPrice) }),
        },
      });
    }
    if (q.yearFrom !== undefined || q.yearTo !== undefined) {
      and.push({ year: { gte: q.yearFrom, lte: q.yearTo } });
    }
    if (q.condition) and.push({ condition: q.condition });
    if (q.transmission) and.push({ transmission: { equals: q.transmission, mode: 'insensitive' } });
    if (q.fuelType) and.push({ fuelType: { equals: q.fuelType, mode: 'insensitive' } });
    if (q.customsStatus) and.push({ customsStatus: q.customsStatus });
    if (q.minMileage !== undefined || q.maxMileage !== undefined) {
      and.push(mileageFilter(q.minMileage, q.maxMileage));
    }
    return { AND: and };
  }
}

/**
 * VEH-017: the filter is in km, but mileage is stored in the unit it was entered in, so
 * vehicles in miles are compared against the km bounds converted to miles.
 */
export function mileageFilter(minKm?: number, maxKm?: number): Prisma.VehicleWhereInput {
  const range = (toUnit: (km: number) => number) => ({
    ...(minKm !== undefined && { gte: BigInt(Math.ceil(toUnit(minKm))) }),
    ...(maxKm !== undefined && { lte: BigInt(Math.floor(toUnit(maxKm))) }),
  });
  return {
    OR: [
      { mileageUnit: MileageUnit.KM, mileage: range((km) => km) },
      { mileageUnit: MileageUnit.MI, mileage: range((km) => km / KM_PER_MILE) },
    ],
  };
}
