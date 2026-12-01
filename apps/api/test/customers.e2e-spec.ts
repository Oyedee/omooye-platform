import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REDACTED } from '../src/customers/customer.service.js';
import { DataRetentionJobs } from '../src/enquiries/data-retention.jobs.js';
import { EnquiriesService } from '../src/enquiries/enquiries.service.js';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createAdmin, createTestApp, loginAs, resetDatabase, resetRateLimits } from './helpers.js';

describe('Customers, data protection and retention jobs (ENQ-001, ENQ-015, ENQ-016, AM-15)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let superAdmin: string;
  let manager: string;
  const http = () => request(app.getHttpServer());

  const enquire = (phone = '08031234567') =>
    http()
      .post('/api/v1/enquiries')
      .send({
        fullName: 'Ada Okafor',
        phone,
        email: 'ada@example.com',
        enquiryType: 'PRICE',
        message: 'My number is 0803 123 4567, call me.',
        consent: true,
        swapMake: 'Honda',
      })
      .expect(201);

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    resetRateLimits(app);
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    manager = await loginAs(app, 'inventory_manager@omooye.test');
  });

  it('lists customers with enquiry counts and history', async () => {
    await enquire();
    await enquire();
    const { body } = await http()
      .get('/api/v1/admin/customers?search=ada')
      .set('Cookie', manager)
      .expect(200);
    expect(body.data).toEqual([
      expect.objectContaining({ fullName: 'Ada Okafor', phone: '+2348031234567', enquiryCount: 2 }),
    ]);
    const history = await http()
      .get(`/api/v1/admin/customers/${body.data[0].id}/enquiries`)
      .set('Cookie', manager)
      .expect(200);
    expect(history.body.data).toHaveLength(2);
  });

  it('exports and anonymises for a Super Admin only, audit-logged', async () => {
    await enquire();
    const customer = await prisma.customer.findFirstOrThrow();
    const url = `/api/v1/admin/customers/${customer.id}`;

    await http().get(`${url}/export`).set('Cookie', manager).expect(403);
    const exported = await http().get(`${url}/export`).set('Cookie', superAdmin).expect(200);
    expect(exported.body.data.customer.phone).toBe('+2348031234567');
    expect(exported.body.data.enquiries[0]).toMatchObject({
      reference: 'ENQ-00001',
      consentVersion: '2026-12-01',
    });

    await http().post(`${url}/anonymise`).set('Cookie', manager).expect(403);
    const { body } = await http().post(`${url}/anonymise`).set('Cookie', superAdmin).expect(200);
    expect(body.data).toMatchObject({
      fullName: 'Anonymised customer',
      email: null,
      enquiryCount: 1,
    });
    expect(body.data.phone).toMatch(/^\+999\d{8}$/);
    expect(body.data.anonymizedAt).toBeTruthy();

    const enquiry = await prisma.enquiry.findFirstOrThrow();
    expect(enquiry).toMatchObject({ message: REDACTED, swapVehicleDetails: null });
    await http().post(`${url}/anonymise`).set('Cookie', superAdmin).expect(409);

    const actions = (await prisma.auditLog.findMany({ where: { entityType: 'Customer' } })).map(
      (a) => a.action,
    );
    expect(actions.sort()).toEqual(['customer.anonymised', 'customer.exported']);

    // A new enquiry from the same number starts a fresh customer record.
    await enquire();
    expect(await prisma.customer.count()).toBe(2);
  });

  it('anonymises customers inactive for 24 months and clears day-old idempotency keys', async () => {
    await enquire();
    await enquire('07011112222');
    const [old] = await prisma.customer.findMany({ orderBy: { createdAt: 'asc' } });
    await prisma.customer.update({
      where: { id: old!.id },
      data: { lastActivityAt: new Date(Date.now() - 25 * 30 * 86_400_000) },
    });
    await prisma.enquiry.updateMany({
      data: { idempotencyKey: 'old-key-123', createdAt: new Date(Date.now() - 2 * 86_400_000) },
      where: { customerId: old!.id },
    });

    expect(await app.get(DataRetentionJobs).anonymiseInactiveCustomers()).toBe(1);
    expect(
      (await prisma.customer.findUniqueOrThrow({ where: { id: old!.id } })).anonymizedAt,
    ).toBeTruthy();
    expect(await prisma.customer.count({ where: { anonymizedAt: null } })).toBe(1);
    const [entry] = await prisma.auditLog.findMany({ where: { action: 'customer.anonymised' } });
    expect(entry?.userId).toBeNull();

    expect(await app.get(EnquiriesService).clearOldIdempotencyKeys()).toBe(1);
  });
});
