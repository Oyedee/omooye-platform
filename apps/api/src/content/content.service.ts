import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { notFound, validationFailed } from '../common/http/errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateFaqDto,
  CreateTestimonialDto,
  UpdateFaqDto,
  UpdateTestimonialDto,
} from './content.dto.js';

/** FAQs and testimonials (CMS-003, CMS-004, CMS-007, AM-14). Every change is audit-logged. */
@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // FAQs

  publishedFaqs() {
    return this.prisma.faq.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, question: true, answer: true },
    });
  }

  allFaqs() {
    return this.prisma.faq.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  }

  createFaq(dto: CreateFaqDto, actor: Actor) {
    return this.write(actor, 'faq.created', 'Faq', async (tx) => {
      const last = await tx.faq.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      return tx.faq.create({ data: { ...dto, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    });
  }

  async updateFaq(id: string, dto: UpdateFaqDto, actor: Actor) {
    await this.faqOrThrow(id);
    return this.write(
      actor,
      'faq.updated',
      'Faq',
      (tx) => tx.faq.update({ where: { id }, data: dto }),
      {
        changed: Object.keys(dto),
      },
    );
  }

  async deleteFaq(id: string, actor: Actor) {
    const faq = await this.faqOrThrow(id);
    await this.write(actor, 'faq.deleted', 'Faq', (tx) => tx.faq.delete({ where: { id } }), {
      question: faq.question,
    });
  }

  /** The request lists every FAQ once, in the new order. */
  async reorderFaqs(ids: string[], actor: Actor) {
    const existing = await this.prisma.faq.findMany({ select: { id: true } });
    const known = new Set(existing.map((f) => f.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      throw validationFailed([{ field: 'ids', message: 'List every FAQ exactly once' }]);
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [sortOrder, id] of ids.entries()) {
        await tx.faq.update({ where: { id }, data: { sortOrder } });
      }
      await this.audit.record(tx, {
        userId: actor.user.id,
        action: 'faq.reordered',
        entityType: 'Faq',
        ipAddress: actor.ipAddress,
      });
    });
    return this.allFaqs();
  }

  // Testimonials

  publishedTestimonials() {
    return this.prisma.testimonial.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      select: { id: true, customerName: true, content: true, rating: true },
    });
  }

  allTestimonials() {
    return this.prisma.testimonial.findMany({ orderBy: { createdAt: 'desc' } });
  }

  createTestimonial(dto: CreateTestimonialDto, actor: Actor) {
    return this.write(actor, 'testimonial.created', 'Testimonial', (tx) =>
      tx.testimonial.create({ data: dto }),
    );
  }

  async updateTestimonial(id: string, dto: UpdateTestimonialDto, actor: Actor) {
    await this.testimonialOrThrow(id);
    return this.write(
      actor,
      'testimonial.updated',
      'Testimonial',
      (tx) => tx.testimonial.update({ where: { id }, data: dto }),
      { changed: Object.keys(dto) },
    );
  }

  async deleteTestimonial(id: string, actor: Actor) {
    await this.testimonialOrThrow(id);
    await this.write(actor, 'testimonial.deleted', 'Testimonial', (tx) =>
      tx.testimonial.delete({ where: { id } }),
    );
  }

  // Helpers

  private async faqOrThrow(id: string) {
    const faq = await this.prisma.faq.findUnique({ where: { id } });
    if (!faq) throw notFound('FAQ not found');
    return faq;
  }

  private async testimonialOrThrow(id: string) {
    const testimonial = await this.prisma.testimonial.findUnique({ where: { id } });
    if (!testimonial) throw notFound('Testimonial not found');
    return testimonial;
  }

  private write<T extends { id: string }>(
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
        metadata,
        ipAddress: actor.ipAddress,
      });
      return record;
    });
  }
}
