import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatStockNumber } from './vehicle-identifiers.js';

export const adminVehicleInclude = {
  make: { select: { id: true, name: true, slug: true } },
  model: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: 'asc' } },
  createdBy: { select: { id: true, name: true } },
  updatedBy: { select: { id: true, name: true } },
} satisfies Prisma.VehicleInclude;

export const adminVehicleListInclude = {
  make: { select: { id: true, name: true, slug: true } },
  model: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, slug: true } },
  images: { where: { isPrimary: true }, take: 1 },
} satisfies Prisma.VehicleInclude;

export type AdminVehicleRecord = Prisma.VehicleGetPayload<{ include: typeof adminVehicleInclude }>;
export type AdminVehicleListRecord = Prisma.VehicleGetPayload<{
  include: typeof adminVehicleListInclude;
}>;

type Db = Prisma.TransactionClient | PrismaService;

/** VEH-001: data access for vehicles. Business rules live in VehiclesService. */
@Injectable()
export class VehiclesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async nextStockNumber(db: Db = this.prisma): Promise<string> {
    const [row] = await db.$queryRaw<{ value: bigint }[]>`
      SELECT nextval('vehicle_stock_number_seq') AS value`;
    if (!row) throw new Error('vehicle_stock_number_seq returned no value');
    return formatStockNumber(row.value);
  }

  create(data: Prisma.VehicleUncheckedCreateInput, db: Db = this.prisma) {
    return db.vehicle.create({ data, include: adminVehicleInclude });
  }

  update(id: string, data: Prisma.VehicleUncheckedUpdateInput, db: Db = this.prisma) {
    return db.vehicle.update({ where: { id }, data, include: adminVehicleInclude });
  }

  findById(id: string, db: Db = this.prisma) {
    return db.vehicle.findUnique({ where: { id }, include: adminVehicleInclude });
  }

  async list(where: Prisma.VehicleWhereInput, page: number, limit: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vehicle.findMany({
        where,
        include: adminVehicleListInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.vehicle.count({ where }),
    ]);
    return { items, total };
  }

  /** Make, model (with its make) and category, for checking a vehicle's catalogue ids. */
  async findCatalogue(ids: { makeId: string; modelId: string; categoryId: string }) {
    const [make, model, category] = await Promise.all([
      this.prisma.vehicleMake.findUnique({ where: { id: ids.makeId } }),
      this.prisma.vehicleModel.findUnique({ where: { id: ids.modelId } }),
      this.prisma.vehicleCategory.findUnique({ where: { id: ids.categoryId } }),
    ]);
    return { make, model, category };
  }
}
