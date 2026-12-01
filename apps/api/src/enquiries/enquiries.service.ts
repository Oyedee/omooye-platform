import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { conflict, notFound, validationFailed } from '../common/http/errors.js';
import { normalisePhone } from '../common/phone/phone.js';
import { CustomerService } from '../customers/customer.service.js';
import {
  AdminRole,
  AvailabilityStatus,
  EnquirySource,
  EnquiryStatus,
  ListingStatus,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { ListEnquiriesQuery, StaffEnquiryDto, WebsiteEnquiryDto } from './dto/enquiry.dto.js';

export const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

const listInclude = {
  customer: { select: { id: true, fullName: true, phone: true, email: true, anonymizedAt: true } },
  vehicle: { select: { id: true, title: true, stockNumber: true, slug: true } },
  assignedTo: { select: { id: true, name: true } },
} satisfies Prisma.EnquiryInclude;

const detailInclude = {
  ...listInclude,
  notes: {
    orderBy: { createdAt: 'asc' },
    include: { author: { select: { id: true, name: true } } },
  },
  saleOf: { select: { id: true, stockNumber: true, soldAt: true } },
} satisfies Prisma.EnquiryInclude;

export type EnquiryListRecord = Prisma.EnquiryGetPayload<{ include: typeof listInclude }>;
export type EnquiryDetailRecord = Prisma.EnquiryGetPayload<{ include: typeof detailInclude }>;

type Fields =
  | Omit<WebsiteEnquiryDto, 'consent' | 'website' | 'marketingOptIn'>
  | Omit<StaffEnquiryDto, 'source' | 'assignedToId'>;

/** Enquiries, API spec §7 (ENQ-002 to ENQ-007, ENQ-012 to ENQ-014). */
@Injectable()
export class EnquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customers: CustomerService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * POST /enquiries. Returns `replayed: true` when the idempotency key was used in the last
   * 24 hours, with the first enquiry's reference (BR-022). Never returns customer data.
   */
  async submitFromWebsite(dto: WebsiteEnquiryDto, idempotencyKey: string | undefined) {
    if (idempotencyKey) {
      const earlier = await this.findByIdempotencyKey(idempotencyKey);
      if (earlier) return { enquiry: earlier, replayed: true };
    }

    const phone = this.phoneOrFail(dto.phone);
    const errors = await this.checkVehicle(dto.vehicleId, { forSale: true });
    errors.push(...this.checkPreferredDate(dto.preferredDate));
    if (errors.length) throw validationFailed(errors);

    const consentVersion = await this.settings.privacyPolicyVersion();
    const now = new Date();
    const { consent: _consent, website: _honeypot, marketingOptIn: _optIn, ...fields } = dto;
    try {
      const enquiry = await this.create(fields, phone, now, {
        source: EnquirySource.WEBSITE,
        consentAt: now,
        consentVersion,
        marketingOptIn: dto.marketingOptIn ?? false,
        idempotencyKey,
      });
      return { enquiry, replayed: false };
    } catch (error) {
      // Two identical submissions raced: the other one won, so answer with its reference.
      if (idempotencyKey && isUniqueViolation(error)) {
        const earlier = await this.findByIdempotencyKey(idempotencyKey);
        if (earlier) return { enquiry: earlier, replayed: true };
      }
      throw error;
    }
  }

  /** POST /admin/enquiries (AM-10). A Sales Representative's own enquiry is assigned to them. */
  async logFromStaff(dto: StaffEnquiryDto, actor: Actor) {
    const phone = this.phoneOrFail(dto.phone);
    const errors = await this.checkVehicle(dto.vehicleId, { forSale: false });
    errors.push(...this.checkPreferredDate(dto.preferredDate));

    let assignedToId = dto.assignedToId ?? null;
    if (actor.user.role === AdminRole.SALES_REPRESENTATIVE) {
      if (assignedToId && assignedToId !== actor.user.id) {
        errors.push({
          field: 'assignedToId',
          message: 'Sales representatives log enquiries for themselves',
        });
      }
      assignedToId = actor.user.id;
    } else if (assignedToId && !(await this.isActiveAdmin(assignedToId))) {
      errors.push({ field: 'assignedToId', message: 'Administrator not found' });
    }
    if (errors.length) throw validationFailed(errors);

    const now = new Date();
    const { source, assignedToId: _ignored, ...fields } = dto;
    const enquiry = await this.create(fields, phone, now, { source, assignedToId }, actor);
    return this.detailOrThrow(enquiry.id, actor);
  }

  list(query: ListEnquiriesQuery, actor: Actor) {
    const where: Prisma.EnquiryWhereInput = {
      ...this.visibleTo(actor),
      status: query.status,
      source: query.source,
      enquiryType: query.enquiryType,
      hasSwapVehicle: query.hasSwapVehicle,
      vehicleId: query.vehicleId,
      ...(query.assignedTo && {
        assignedToId: query.assignedTo === 'unassigned' ? null : query.assignedTo,
      }),
    };
    if (query.search) {
      const phone = normalisePhone(query.search);
      where.OR = [
        { reference: { equals: query.search, mode: 'insensitive' } },
        { customer: { fullName: { contains: query.search, mode: 'insensitive' } } },
        { customer: { email: { contains: query.search, mode: 'insensitive' } } },
        ...(phone ? [{ customer: { phone } }] : []),
      ];
    }
    return this.prisma.$transaction([
      this.prisma.enquiry.findMany({
        where,
        include: listInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.enquiry.count({ where }),
    ]);
  }

  /** Sales Representatives only see enquiries assigned to them; others get 404, not 403. */
  async detailOrThrow(id: string, actor: Actor) {
    const enquiry = await this.prisma.enquiry.findFirst({
      where: { id, ...this.visibleTo(actor) },
      include: detailInclude,
    });
    if (!enquiry) throw notFound('Enquiry not found');
    const history = await this.prisma.auditLog.findMany({
      where: { entityType: 'Enquiry', entityId: id },
      orderBy: { createdAt: 'asc' },
      select: {
        action: true,
        metadata: true,
        createdAt: true,
        user: { select: { id: true, name: true } },
      },
    });
    return { enquiry, history };
  }

  /**
   * ENQ-004. The first move away from NEW records `contacted_at` (for the first-response
   * metric); CONVERTED records `converted_at`.
   */
  async changeStatus(id: string, status: EnquiryStatus, actor: Actor) {
    const { enquiry } = await this.detailOrThrow(id, actor);
    if (enquiry.status === status) return this.detailOrThrow(id, actor);
    const now = new Date();
    await this.update(
      id,
      { status: enquiry.status },
      {
        status,
        ...(!enquiry.contactedAt && status !== EnquiryStatus.NEW && { contactedAt: now }),
        ...(status === EnquiryStatus.CONVERTED && { convertedAt: now }),
      },
      actor,
      'enquiry.status_changed',
      { from: enquiry.status, to: status },
    );
    return this.detailOrThrow(id, actor);
  }

  /** ENQ-005: Super Admin only (the controller enforces it). */
  async assign(id: string, assignedToId: string | null, actor: Actor) {
    const { enquiry } = await this.detailOrThrow(id, actor);
    if (assignedToId && !(await this.isActiveAdmin(assignedToId))) {
      throw validationFailed([{ field: 'assignedToId', message: 'Administrator not found' }]);
    }
    await this.update(
      id,
      { assignedToId: enquiry.assignedToId },
      { assignedToId },
      actor,
      'enquiry.assigned',
      { from: enquiry.assignedToId, to: assignedToId },
    );
    return this.detailOrThrow(id, actor);
  }

  /** ENQ-006 */
  async addNote(id: string, content: string, actor: Actor) {
    await this.detailOrThrow(id, actor);
    return this.prisma.enquiryNote.create({
      data: { enquiryId: id, authorId: actor.user.id, content },
      include: { author: { select: { id: true, name: true } } },
    });
  }

  /** ENQ-007 */
  async setFollowUp(id: string, followUpAt: Date | null, actor: Actor) {
    await this.detailOrThrow(id, actor);
    if (followUpAt && followUpAt.getTime() < Date.now() - 60_000) {
      throw validationFailed([{ field: 'followUpAt', message: 'Choose a time in the future' }]);
    }
    await this.update(id, {}, { followUpAt }, actor, 'enquiry.follow_up_set', {
      followUpAt: followUpAt?.toISOString() ?? null,
    });
    return this.detailOrThrow(id, actor);
  }

  /** Daily (API spec §15): keys only matter for 24 hours (AM-15). */
  async clearOldIdempotencyKeys(now = new Date()) {
    const { count } = await this.prisma.enquiry.updateMany({
      where: {
        idempotencyKey: { not: null },
        createdAt: { lt: new Date(now.getTime() - IDEMPOTENCY_WINDOW_MS) },
      },
      data: { idempotencyKey: null },
    });
    return count;
  }

  // Helpers

  private async create(
    fields: Fields,
    phone: string,
    now: Date,
    extra: Partial<Prisma.EnquiryUncheckedCreateInput> & { source: EnquirySource },
    actor?: Actor,
  ) {
    // `phone` arrives as typed; the normalised one is the `phone` argument.
    const {
      fullName,
      phone: _typed,
      email,
      hasSwapVehicle,
      swapMake,
      swapModel,
      swapYear,
      preferredDate,
      ...rest
    } = fields;
    const swap = [swapYear, swapMake, swapModel].filter(Boolean).join(' ') || null;

    return this.prisma.$transaction(async (tx) => {
      // A key older than 24 hours may still be stored until the daily cleanup; free it.
      if (extra.idempotencyKey) {
        await tx.enquiry.updateMany({
          where: { idempotencyKey: extra.idempotencyKey },
          data: { idempotencyKey: null },
        });
      }
      const customer = await this.customers.findOrCreate(tx, { fullName, phone, email }, now);
      const [row] = await tx.$queryRaw<{ value: bigint }[]>`
        SELECT nextval('enquiry_reference_seq') AS value`;
      const enquiry = await tx.enquiry.create({
        data: {
          ...rest,
          ...extra,
          reference: `ENQ-${String(row!.value).padStart(5, '0')}`,
          customerId: customer.id,
          hasSwapVehicle: Boolean(hasSwapVehicle || swap),
          swapVehicleDetails: swap,
          preferredDate: preferredDate ? new Date(`${preferredDate}T00:00:00Z`) : null,
        },
      });
      await this.audit.record(tx, {
        userId: actor?.user.id ?? null,
        action: 'enquiry.created',
        entityType: 'Enquiry',
        entityId: enquiry.id,
        metadata: { reference: enquiry.reference, source: enquiry.source },
        ipAddress: actor?.ipAddress,
      });
      return enquiry;
    });
  }

  /** Conditional update + audit entry in one transaction; 409 if someone changed it first. */
  private update(
    id: string,
    expected: Prisma.EnquiryWhereInput,
    data: Prisma.EnquiryUncheckedUpdateManyInput,
    actor: Actor,
    action: string,
    metadata: Record<string, string | null>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.enquiry.updateMany({ where: { id, ...expected }, data });
      if (count === 0)
        throw conflict('This enquiry was changed by someone else. Reload and try again.');
      await this.audit.record(tx, {
        userId: actor.user.id,
        action,
        entityType: 'Enquiry',
        entityId: id,
        metadata,
        ipAddress: actor.ipAddress,
      });
    });
  }

  private visibleTo(actor: Actor): Prisma.EnquiryWhereInput {
    return actor.user.role === AdminRole.SALES_REPRESENTATIVE
      ? { assignedToId: actor.user.id }
      : {};
  }

  private findByIdempotencyKey(key: string) {
    return this.prisma.enquiry.findFirst({
      where: {
        idempotencyKey: key,
        createdAt: { gte: new Date(Date.now() - IDEMPOTENCY_WINDOW_MS) },
      },
      select: { reference: true, createdAt: true },
    });
  }

  private phoneOrFail(input: string): string {
    const phone = normalisePhone(input);
    if (!phone) {
      throw validationFailed([
        {
          field: 'phone',
          message: 'Enter a phone number, with the country code if it is not Nigerian',
        },
      ]);
    }
    return phone;
  }

  /** Website enquiries need a car that's for sale; staff may log one about any car on record. */
  private async checkVehicle(vehicleId: string | undefined, { forSale }: { forSale: boolean }) {
    if (!vehicleId) return [];
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { listingStatus: true, availabilityStatus: true },
    });
    const ok =
      vehicle &&
      (forSale
        ? vehicle.listingStatus === ListingStatus.PUBLISHED &&
          vehicle.availabilityStatus !== AvailabilityStatus.SOLD
        : vehicle.listingStatus !== ListingStatus.ARCHIVED);
    return ok
      ? []
      : [
          {
            field: 'vehicleId',
            message: forSale ? 'This car is no longer available' : 'Vehicle not found',
          },
        ];
  }

  private checkPreferredDate(date: string | undefined) {
    if (!date) return [];
    const parsed = new Date(`${date}T00:00:00Z`);
    // "Today" in the earliest time zone (UTC-12), so a visitor just past midnight in Lagos
    // or California isn't told their today is in the past.
    const today = new Date(
      new Date(Date.now() - 12 * 3_600_000).toISOString().slice(0, 10) + 'T00:00:00Z',
    );
    if (Number.isNaN(parsed.getTime()) || parsed < today) {
      return [{ field: 'preferredDate', message: 'Choose today or a later date' }];
    }
    return [];
  }

  private async isActiveAdmin(id: string) {
    return (await this.prisma.adminUser.count({ where: { id, isActive: true } })) > 0;
  }
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
