import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

export const ANONYMISED_NAME = 'Anonymised customer';
export const REDACTED = '[Removed under the data retention policy]';

/**
 * A placeholder that still satisfies the E.164 CHECK constraint. +999 is not an assigned
 * country code, so it can never match a real customer's number.
 */
export const anonymisedPhone = (customerId: string) =>
  `+999${customerId.replace(/\D/g, '').padEnd(8, '0').slice(0, 8)}`;

/**
 * ENQ-001, ENQ-003, ENQ-015: customers are found by their E.164 phone number. Runs inside the
 * caller's transaction so the customer and its enquiry are created together.
 */
@Injectable()
export class CustomerService {
  async findOrCreate(
    tx: Prisma.TransactionClient,
    input: { fullName: string; phone: string; email?: string },
    now = new Date(),
  ) {
    const existing = await tx.customer.findFirst({
      where: { phone: input.phone, anonymizedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    if (existing) {
      return tx.customer.update({
        where: { id: existing.id },
        data: {
          lastActivityAt: now,
          ...(!existing.email && input.email && { email: input.email }),
        },
      });
    }
    return tx.customer.create({
      data: {
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        lastActivityAt: now,
      },
    });
  }

  /**
   * AM-07: replaces name, phone and email, and removes free text that may identify the person
   * (enquiry messages, swap details and staff notes). Counts, types, statuses and dates stay,
   * so reports still add up.
   */
  async anonymise(tx: Prisma.TransactionClient, customerId: string, now = new Date()) {
    await tx.enquiry.updateMany({
      where: { customerId },
      data: { message: REDACTED, swapVehicleDetails: null },
    });
    await tx.enquiryNote.updateMany({
      where: { enquiry: { customerId } },
      data: { content: REDACTED },
    });
    return tx.customer.update({
      where: { id: customerId },
      data: {
        fullName: ANONYMISED_NAME,
        phone: anonymisedPhone(customerId),
        email: null,
        anonymizedAt: now,
      },
    });
  }
}
