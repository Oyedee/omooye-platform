import { Injectable } from '@nestjs/common';
import { notFound } from '../../common/http/errors.js';
import {
  AvailabilityStatus,
  ListingStatus,
  MileageUnit,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { KM_PER_MILE } from '../../settings/pricing.js';
import type { PublicVehiclesQuery } from './dto/public-vehicles.query.js';

/** On sale: published and available or reserved. Featured, recent and similar cars. */
export const ON_SALE = {
  listingStatus: ListingStatus.PUBLISHED,
  availabilityStatus: { in: [AvailabilityStatus.AVAILABLE, AvailabilityStatus.RESERVED] },
} satisfies Prisma.VehicleWhereInput;

/**
 * On the website: every published vehicle, sold ones included (marked Sold). A vehicle only
 * leaves the website when it is unpublished or archived.
 */
export const LISTED = { listingStatus: ListingStatus.PUBLISHED } satisfies Prisma.VehicleWhereInput;

const SOLD = { availabilityStatus: AvailabilityStatus.SOLD } satisfies Prisma.VehicleWhereInput;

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
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The listing: cars on sale first in the chosen order, then sold cars in the same order,
   * paged as one list.
   */
  async browse(query: PublicVehiclesQuery) {
    const where = await this.filters(query);
    const onSale: Prisma.VehicleWhereInput = { AND: [where, ON_SALE] };
    const sold: Prisma.VehicleWhereInput = { AND: [where, SOLD] };
    const [onSaleTotal, soldTotal] = await this.prisma.$transaction([
      this.prisma.vehicle.count({ where: onSale }),
      this.prisma.vehicle.count({ where: sold }),
    ]);

    const start = (query.page - 1) * query.limit;
    const fromOnSale = Math.max(0, Math.min(query.limit, onSaleTotal - start));
    const fromSold = query.limit - fromOnSale;
    const page = (part: Prisma.VehicleWhereInput, skip: number, take: number) =>
      take > 0
        ? this.prisma.vehicle.findMany({
            where: part,
            include: publicCardInclude,
            orderBy: ORDER[query.sort],
            skip,
            take,
          })
        : Promise.resolve([]);
    const [available, soldItems] = await Promise.all([
      page(onSale, start, fromOnSale),
      page(sold, Math.max(0, start - onSaleTotal), fromSold),
    ]);
    return { items: [...available, ...soldItems], total: onSaleTotal + soldTotal };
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
   * A published vehicle by slug, sold ones included for as long as they stay published.
   * Drafts, unpublished and archived vehicles are 404.
   */
  async bySlug(slug: string): Promise<PublicDetailRecord> {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { slug, ...LISTED },
      include: publicDetailInclude,
    });
    if (!vehicle) throw notFound('Vehicle not found');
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

  /** WEB-011: slugs for the sitemap: every vehicle on the website, sold ones included. */
  async sitemap() {
    return this.prisma.vehicle.findMany({
      where: LISTED,
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: 'desc' },
    });
  }

  private async filters(q: PublicVehiclesQuery): Promise<Prisma.VehicleWhereInput> {
    const and: Prisma.VehicleWhereInput[] = [LISTED];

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
