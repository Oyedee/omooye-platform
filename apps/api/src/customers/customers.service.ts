import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { conflict, notFound } from '../common/http/errors.js';
import { normalisePhone } from '../common/phone/phone.js';
import { AdminRole, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CustomerService } from './customer.service.js';

const customerSelect = {
  id: true,
  fullName: true,
  phone: true,
  email: true,
  createdAt: true,
  lastActivityAt: true,
  anonymizedAt: true,
  _count: { select: { enquiries: true } },
} satisfies Prisma.CustomerSelect;

type CustomerRow = Prisma.CustomerGetPayload<{ select: typeof customerSelect }>;

export function toCustomer({ _count, createdAt, ...c }: CustomerRow) {
  return { ...c, firstContactAt: createdAt, enquiryCount: _count.enquiries };
}

/** Customers, API spec §9 (FR-014). Sales Representatives see the customers of their enquiries. */
@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customers: CustomerService,
    private readonly audit: AuditService,
  ) {}

  async list(query: { page: number; limit: number; search?: string }, actor: Actor) {
    const where: Prisma.CustomerWhereInput = { ...this.visibleTo(actor) };
    if (query.search) {
      const phone = normalisePhone(query.search);
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        ...(phone ? [{ phone }] : []),
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        select: customerSelect,
        orderBy: [{ lastActivityAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.customer.count({ where }),
    ]);
    return { items: items.map(toCustomer), total };
  }

  async getOrThrow(id: string, actor: Actor) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, ...this.visibleTo(actor) },
      select: customerSelect,
    });
    if (!customer) throw notFound('Customer not found');
    return toCustomer(customer);
  }

  async enquiries(id: string, actor: Actor) {
    await this.getOrThrow(id, actor);
    return this.prisma.enquiry.findMany({
      where: {
        customerId: id,
        ...(actor.user.role === AdminRole.SALES_REPRESENTATIVE && { assignedToId: actor.user.id }),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        reference: true,
        source: true,
        enquiryType: true,
        status: true,
        createdAt: true,
        vehicle: { select: { id: true, title: true, stockNumber: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });
  }

  /** ENQ-015 (AM-07): everything held about one person, as JSON. Super Admin; audit-logged. */
  async export(id: string, actor: Actor) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        enquiries: {
          orderBy: { createdAt: 'asc' },
          include: {
            vehicle: { select: { title: true, stockNumber: true } },
            notes: { orderBy: { createdAt: 'asc' }, select: { content: true, createdAt: true } },
          },
        },
      },
    });
    if (!customer) throw notFound('Customer not found');
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        userId: actor.user.id,
        action: 'customer.exported',
        entityType: 'Customer',
        entityId: id,
        ipAddress: actor.ipAddress,
      }),
    );
    return {
      exportedAt: new Date().toISOString(),
      customer: {
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        firstContactAt: customer.createdAt,
        lastActivityAt: customer.lastActivityAt,
        anonymizedAt: customer.anonymizedAt,
      },
      enquiries: customer.enquiries.map((e) => ({
        reference: e.reference,
        createdAt: e.createdAt,
        source: e.source,
        enquiryType: e.enquiryType,
        status: e.status,
        vehicle: e.vehicle,
        message: e.message,
        preferredChannel: e.preferredChannel,
        preferredTime: e.preferredTime,
        preferredDate: e.preferredDate?.toISOString().slice(0, 10) ?? null,
        swapVehicleDetails: e.swapVehicleDetails,
        consentAt: e.consentAt,
        consentVersion: e.consentVersion,
        marketingOptIn: e.marketingOptIn,
        notes: e.notes,
      })),
    };
  }

  /** ENQ-015 (AM-07): Super Admin; audit-logged. */
  async anonymise(id: string, actor: Actor) {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw notFound('Customer not found');
    if (customer.anonymizedAt) throw conflict('This customer is already anonymised');
    await this.prisma.$transaction(async (tx) => {
      await this.customers.anonymise(tx, id);
      await this.audit.record(tx, {
        userId: actor.user.id,
        action: 'customer.anonymised',
        entityType: 'Customer',
        entityId: id,
        ipAddress: actor.ipAddress,
      });
    });
    return this.getOrThrow(id, actor);
  }

  private visibleTo(actor: Actor): Prisma.CustomerWhereInput {
    return actor.user.role === AdminRole.SALES_REPRESENTATIVE
      ? { enquiries: { some: { assignedToId: actor.user.id } } }
      : {};
  }
}
