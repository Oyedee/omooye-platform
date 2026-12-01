import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createAdmin,
  createTestApp,
  createVehicle,
  loginAs,
  resetDatabase,
  resetRateLimits,
  seedCatalogue,
} from './helpers.js';

describe('Enquiries (ENQ-002 to ENQ-007, ENQ-012 to ENQ-014)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  let superAdmin: string;
  let rep: string;
  let repId: string;
  let otherRepId: string;
  const http = () => request(app.getHttpServer());

  const form = (overrides: Record<string, unknown> = {}) => ({
    fullName: 'Ada Okafor',
    phone: '0803 123 4567',
    email: 'Ada@Example.com',
    enquiryType: 'INSPECTION',
    message: 'Can I see the car on Saturday?',
    preferredChannel: 'WHATSAPP',
    preferredTime: 'MORNING',
    consent: true,
    ...overrides,
  });
  const submit = (body: Record<string, unknown>, key?: string) => {
    const req = http().post('/api/v1/enquiries');
    if (key) req.set('Idempotency-Key', key);
    return req.send(body);
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    resetRateLimits(app);
    catalogue = await seedCatalogue(prisma);
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    repId = (await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE)).id;
    otherRepId = (
      await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE, { email: 'rep2@omooye.test' })
    ).id;
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    rep = await loginAs(app, 'sales_representative@omooye.test');
  });

  describe('website form (POST /enquiries)', () => {
    it('stores the enquiry with E.164 phone, consent version and WEBSITE source, returning only the reference', async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED' },
      });
      const { body } = await submit(
        form({
          vehicleId: vehicle.id,
          hasSwapVehicle: true,
          swapMake: 'Honda',
          swapModel: 'Accord',
          swapYear: 2015,
          marketingOptIn: true,
        }),
      ).expect(201);

      expect(Object.keys(body.data).sort()).toEqual(['createdAt', 'reference']);
      expect(body.data.reference).toBe('ENQ-00001');

      const enquiry = await prisma.enquiry.findFirstOrThrow({ include: { customer: true } });
      expect(enquiry).toMatchObject({
        source: 'WEBSITE',
        status: 'NEW',
        vehicleId: vehicle.id,
        consentVersion: '2026-12-01',
        marketingOptIn: true,
        hasSwapVehicle: true,
        swapVehicleDetails: '2015 Honda Accord',
      });
      expect(enquiry.consentAt).toBeTruthy();
      expect(enquiry.customer).toMatchObject({ phone: '+2348031234567', email: 'ada@example.com' });
      expect(enquiry.customer.lastActivityAt).toBeTruthy();
    });

    it('rejects a missing consent, a bad phone and a sold car with field errors', async () => {
      const sold = await createVehicle(prisma, catalogue, {
        data: { listingStatus: 'PUBLISHED', availabilityStatus: 'SOLD' },
      });
      const fields = async (body: Record<string, unknown>) =>
        (await submit(body).expect(422)).body.errors.map((e: { field: string }) => e.field);

      expect(await fields(form({ consent: false }))).toEqual(['consent']);
      expect(await fields(form({ phone: '12345' }))).toEqual(['phone']);
      resetRateLimits(app);
      expect(await fields(form({ vehicleId: sold.id }))).toEqual(['vehicleId']);
      expect(await fields(form({ preferredDate: '2020-01-01' }))).toEqual(['preferredDate']);
      expect(await prisma.enquiry.count()).toBe(0);
    });

    it('ignores a client-sent source (AM-10)', async () => {
      await submit({ ...form(), source: 'PHONE' }).expect(422);
    });

    it('answers a repeated Idempotency-Key with the first enquiry and creates nothing (BR-022)', async () => {
      const first = await submit(form(), 'key-0000-aaaa').expect(201);
      const again = await submit(form({ message: 'Different text' }), 'key-0000-aaaa').expect(200);
      expect(again.body.data.reference).toBe(first.body.data.reference);
      expect(await prisma.enquiry.count()).toBe(1);
      await submit(form(), 'bad key!').expect(400);
    });

    it('reuses the customer for the same phone in another format', async () => {
      await submit(form()).expect(201);
      await submit(form({ phone: '+234 803 123 4567', fullName: 'Ada O.' })).expect(201);
      expect(await prisma.customer.count()).toBe(1);
      expect(await prisma.enquiry.count()).toBe(2);
    });

    it('stores nothing when the honeypot is filled', async () => {
      await submit(form({ website: 'http://spam.example' })).expect(201);
      expect(await prisma.enquiry.count()).toBe(0);
    });

    it('limits submissions to five a minute', async () => {
      for (let i = 0; i < 5; i += 1) await submit(form({ phone: `0803123456${i}` })).expect(201);
      await submit(form()).expect(429);
    });
  });

  describe('staff-logged enquiries (AM-10)', () => {
    it("assigns a sales rep's own enquiry to them and needs no consent", async () => {
      const { body } = await http()
        .post('/api/v1/admin/enquiries')
        .set('Cookie', rep)
        .send({ ...form({ consent: undefined }), source: 'PHONE' })
        .expect(201);
      expect(body.data).toMatchObject({
        source: 'PHONE',
        assignedTo: { id: repId },
        consentAt: null,
      });

      await http()
        .post('/api/v1/admin/enquiries')
        .set('Cookie', rep)
        .send({ ...form({ consent: undefined }), source: 'WEBSITE' })
        .expect(422);
    });
  });

  describe('managing enquiries', () => {
    const create = async () => {
      await submit(form()).expect(201);
      return prisma.enquiry.findFirstOrThrow();
    };

    it('shows sales reps only their own enquiries', async () => {
      const enquiry = await create();
      await http().get(`/api/v1/admin/enquiries/${enquiry.id}`).set('Cookie', rep).expect(404);
      expect(
        (await http().get('/api/v1/admin/enquiries').set('Cookie', rep).expect(200)).body.meta
          .total,
      ).toBe(0);

      await http()
        .patch(`/api/v1/admin/enquiries/${enquiry.id}/assign`)
        .set('Cookie', rep)
        .send({ assignedToId: repId })
        .expect(403);
      await http()
        .patch(`/api/v1/admin/enquiries/${enquiry.id}/assign`)
        .set('Cookie', superAdmin)
        .send({ assignedToId: repId })
        .expect(200);

      const list = await http().get('/api/v1/admin/enquiries').set('Cookie', rep).expect(200);
      expect(list.body.data[0]).toMatchObject({
        reference: 'ENQ-00001',
        customer: { phone: '+2348031234567' },
      });
    });

    it('records contacted and converted times, notes, follow-ups and history', async () => {
      const enquiry = await create();
      const url = `/api/v1/admin/enquiries/${enquiry.id}`;

      const contacted = await http()
        .patch(`${url}/status`)
        .set('Cookie', superAdmin)
        .send({ status: 'CONTACTED' })
        .expect(200);
      expect(contacted.body.data.contactedAt).toBeTruthy();
      const converted = await http()
        .patch(`${url}/status`)
        .set('Cookie', superAdmin)
        .send({ status: 'CONVERTED' })
        .expect(200);
      expect(converted.body.data.convertedAt).toBeTruthy();

      await http()
        .post(`${url}/notes`)
        .set('Cookie', superAdmin)
        .send({ content: 'Called, coming Saturday.' })
        .expect(201);
      const followUpAt = new Date(Date.now() + 86_400_000).toISOString();
      await http()
        .patch(`${url}/follow-up`)
        .set('Cookie', superAdmin)
        .send({ followUpAt })
        .expect(200);
      await http().patch(`${url}/follow-up`).set('Cookie', superAdmin).send({}).expect(422);

      const { body } = await http().get(url).set('Cookie', superAdmin).expect(200);
      expect(body.data.notes).toEqual([
        expect.objectContaining({ content: 'Called, coming Saturday.' }),
      ]);
      expect(body.data.followUpAt).toBe(followUpAt);
      expect(body.data.history.map((h: { action: string }) => h.action)).toEqual([
        'enquiry.created',
        'enquiry.status_changed',
        'enquiry.status_changed',
        'enquiry.follow_up_set',
      ]);
    });

    it('filters by status, source, type, swap and assignee, and searches by phone', async () => {
      await submit(form()).expect(201);
      await submit(
        form({ phone: '+1 909 555 0100', enquiryType: 'SWAP', hasSwapVehicle: true }),
      ).expect(201);
      await http()
        .post('/api/v1/admin/enquiries')
        .set('Cookie', superAdmin)
        .send({
          ...form({ consent: undefined, phone: '07011112222' }),
          source: 'SHOWROOM',
          assignedToId: otherRepId,
        })
        .expect(201);

      const total = async (query: string) =>
        (await http().get(`/api/v1/admin/enquiries?${query}`).set('Cookie', superAdmin).expect(200))
          .body.meta.total;
      expect(await total('source=WEBSITE')).toBe(2);
      expect(await total('enquiryType=SWAP')).toBe(1);
      expect(await total('hasSwapVehicle=true')).toBe(1);
      expect(await total(`assignedTo=${otherRepId}`)).toBe(1);
      expect(await total('assignedTo=unassigned')).toBe(2);
      expect(await total('search=0909 555 0100')).toBe(0);
      expect(await total(`search=${encodeURIComponent('+19095550100')}`)).toBe(1);
      expect(await total('search=ENQ-00003')).toBe(1);
    });
  });
});
