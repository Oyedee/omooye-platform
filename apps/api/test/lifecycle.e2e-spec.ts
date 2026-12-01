import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import { MailService } from '../src/mail/mail.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { ReservationExpiryService } from '../src/vehicles/lifecycle/reservation-expiry.service.js';
import {
  createAdmin,
  createTestApp,
  createVehicle,
  loginAs,
  resetDatabase,
  seedCatalogue,
} from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;

describe('Vehicle lifecycle (VEH-007 to VEH-010, VEH-015, VEH-018, VEH-019)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  let superAdmin: string;
  let manager: string;
  let salesRep: string;
  const http = () => request(app.getHttpServer());
  const url = (id: string, action: string) => `/api/v1/admin/vehicles/${id}/${action}`;
  const audit = (action: string) => prisma.auditLog.findMany({ where: { action } });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    catalogue = await seedCatalogue(prisma);
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE);
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    manager = await loginAs(app, 'inventory_manager@omooye.test');
    salesRep = await loginAs(app, 'sales_representative@omooye.test');
    app.get(MailService).outbox.length = 0;
  });

  describe('publishing', () => {
    it('publishes a ready vehicle, warns about few photos and audits it', async () => {
      const vehicle = await createVehicle(prisma, catalogue, { images: 3 });
      const { body } = await http()
        .post(url(vehicle.id, 'publish'))
        .set('Cookie', manager)
        .expect(200);

      expect(body.data.listingStatus).toBe('PUBLISHED');
      expect(body.data.publishedAt).toBeTruthy();
      expect(body.warnings).toEqual([expect.objectContaining({ code: 'FEW_IMAGES' })]);
      expect(await audit('vehicle.published')).toHaveLength(1);
    });

    it('publishes without warnings at eight photos', async () => {
      const vehicle = await createVehicle(prisma, catalogue, { images: 8 });
      const { body } = await http()
        .post(url(vehicle.id, 'publish'))
        .set('Cookie', manager)
        .expect(200);
      expect(body.warnings).toEqual([]);
    });

    it('refuses a vehicle without a primary image or VIN (BR-005, BR-016)', async () => {
      const vehicle = await createVehicle(prisma, catalogue, { data: { vin: null } });
      const { body } = await http()
        .post(url(vehicle.id, 'publish'))
        .set('Cookie', manager)
        .expect(422);
      expect(body.message).toBe('This vehicle is not ready to publish');
      expect(body.errors.map((e: { field: string }) => e.field)).toEqual(['images', 'vin']);
    });

    it('refuses a vehicle whose model was deactivated', async () => {
      const vehicle = await createVehicle(prisma, catalogue, { images: 1 });
      await prisma.vehicleModel.update({
        where: { id: catalogue.camry.id },
        data: { isActive: false },
      });
      await http().post(url(vehicle.id, 'publish')).set('Cookie', manager).expect(422);
    });

    it('keeps sales representatives out', async () => {
      const vehicle = await createVehicle(prisma, catalogue, { images: 1 });
      await http().post(url(vehicle.id, 'publish')).set('Cookie', salesRep).expect(403);
    });

    it('unpublishes, which also unfeatures, and refuses to unpublish twice', async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED', isFeatured: true },
      });
      const { body } = await http()
        .post(url(vehicle.id, 'unpublish'))
        .set('Cookie', manager)
        .expect(200);
      expect(body.data).toMatchObject({ listingStatus: 'UNPUBLISHED', isFeatured: false });
      await http().post(url(vehicle.id, 'unpublish')).set('Cookie', manager).expect(409);
    });

    it("won't let a published vehicle lose its VIN", async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED' },
      });
      await http()
        .patch(`/api/v1/admin/vehicles/${vehicle.id}`)
        .set('Cookie', manager)
        .send({ vin: null })
        .expect(422);
    });
  });

  describe('archiving (AM-12)', () => {
    it('archives keeping availability, blocks edits, and restores to unpublished', async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED', availabilityStatus: 'SOLD', soldAt: new Date() },
      });

      const archived = await http()
        .post(url(vehicle.id, 'archive'))
        .set('Cookie', manager)
        .expect(200);
      expect(archived.body.data).toMatchObject({
        listingStatus: 'ARCHIVED',
        availabilityStatus: 'SOLD',
      });
      expect(archived.body.data.archivedAt).toBeTruthy();

      await http().post(url(vehicle.id, 'publish')).set('Cookie', manager).expect(409);
      await http().post(url(vehicle.id, 'archive')).set('Cookie', manager).expect(409);

      const restored = await http()
        .post(url(vehicle.id, 'restore'))
        .set('Cookie', manager)
        .expect(200);
      expect(restored.body.data).toMatchObject({ listingStatus: 'UNPUBLISHED', archivedAt: null });
      expect(await audit('vehicle.restored')).toHaveLength(1);
    });
  });

  describe('featuring (BR-006)', () => {
    it('features published vehicles only, never sold ones', async () => {
      const draft = await createVehicle(prisma, catalogue, { images: 1 });
      await http()
        .patch(url(draft.id, 'feature'))
        .set('Cookie', manager)
        .send({ isFeatured: true })
        .expect(422);

      const sold = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED', availabilityStatus: 'SOLD' },
      });
      await http()
        .patch(url(sold.id, 'feature'))
        .set('Cookie', manager)
        .send({ isFeatured: true })
        .expect(422);

      const live = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED' },
      });
      const { body } = await http()
        .patch(url(live.id, 'feature'))
        .set('Cookie', manager)
        .send({ isFeatured: true })
        .expect(200);
      expect(body.data.isFeatured).toBe(true);
    });
  });

  describe('availability (AM-13)', () => {
    const status = (id: string, cookie: string, body: Record<string, unknown>) =>
      http().patch(url(id, 'status')).set('Cookie', cookie).send(body);

    it('reserves with an end date, then releases', async () => {
      const vehicle = await createVehicle(prisma, catalogue);
      const until = new Date(Date.now() + 3 * DAY).toISOString();

      await status(vehicle.id, manager, { availabilityStatus: 'RESERVED' }).expect(422);
      const reserved = await status(vehicle.id, manager, {
        availabilityStatus: 'RESERVED',
        reservedUntil: until,
      }).expect(200);
      expect(reserved.body.data).toMatchObject({
        availabilityStatus: 'RESERVED',
        reservedUntil: until,
      });

      const released = await status(vehicle.id, manager, {
        availabilityStatus: 'AVAILABLE',
      }).expect(200);
      expect(released.body.data).toMatchObject({
        availabilityStatus: 'AVAILABLE',
        reservedUntil: null,
      });
    });

    it('rejects reservations in the past or too far ahead', async () => {
      const vehicle = await createVehicle(prisma, catalogue);
      await status(vehicle.id, manager, {
        availabilityStatus: 'RESERVED',
        reservedUntil: new Date(Date.now() - DAY).toISOString(),
      }).expect(422);
      await status(vehicle.id, manager, {
        availabilityStatus: 'RESERVED',
        reservedUntil: new Date(Date.now() + 365 * DAY).toISOString(),
      }).expect(422);
    });

    it("doesn't let sales representatives reserve (BR-024)", async () => {
      const vehicle = await createVehicle(prisma, catalogue);
      await status(vehicle.id, salesRep, {
        availabilityStatus: 'RESERVED',
        reservedUntil: new Date(Date.now() + DAY).toISOString(),
      }).expect(403);
    });

    it('sells with the enquiry that led to it, which unfeatures the vehicle', async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        images: 1,
        data: { listingStatus: 'PUBLISHED', isFeatured: true },
      });
      const customer = await prisma.customer.create({
        data: { fullName: 'Ada Buyer', phone: '+2348012345678' },
      });
      const enquiry = await prisma.enquiry.create({
        data: {
          reference: 'ENQ-0001',
          customerId: customer.id,
          vehicleId: vehicle.id,
          source: 'PHONE',
          message: 'Is it still available?',
        },
      });
      const other = await createVehicle(prisma, catalogue);

      await status(other.id, manager, {
        availabilityStatus: 'SOLD',
        soldEnquiryId: enquiry.id,
      }).expect(422);

      const { body } = await status(vehicle.id, manager, {
        availabilityStatus: 'SOLD',
        soldEnquiryId: enquiry.id,
      }).expect(200);
      expect(body.data).toMatchObject({ availabilityStatus: 'SOLD', isFeatured: false });
      expect(body.data.soldAt).toBeTruthy();
      expect((await audit('vehicle.sold'))[0]?.metadata).toMatchObject({
        soldEnquiryId: enquiry.id,
      });
    });

    it('reverses a sale only for a Super Admin with a reason', async () => {
      const vehicle = await createVehicle(prisma, catalogue, {
        data: { availabilityStatus: 'SOLD', soldAt: new Date() },
      });

      await status(vehicle.id, manager, {
        availabilityStatus: 'AVAILABLE',
        reason: 'Buyer pulled out',
      }).expect(403);
      await status(vehicle.id, superAdmin, { availabilityStatus: 'AVAILABLE' }).expect(422);
      await status(vehicle.id, superAdmin, { availabilityStatus: 'RESERVED' }).expect(422);

      const { body } = await status(vehicle.id, superAdmin, {
        availabilityStatus: 'AVAILABLE',
        reason: 'Buyer pulled out',
      }).expect(200);
      expect(body.data).toMatchObject({ availabilityStatus: 'AVAILABLE', soldAt: null });
      expect((await audit('vehicle.sale_reversed'))[0]?.metadata).toMatchObject({
        reason: 'Buyer pulled out',
      });
    });

    it('rejects fields that do not belong to the change', async () => {
      const vehicle = await createVehicle(prisma, catalogue);
      const { body } = await status(vehicle.id, manager, {
        availabilityStatus: 'SOLD',
        reservedUntil: new Date(Date.now() + DAY).toISOString(),
      }).expect(422);
      expect(body.errors[0].field).toBe('reservedUntil');
    });
  });

  describe('reservation expiry job (BR-019)', () => {
    it('returns expired reservations to available, audits without a user and emails the managers', async () => {
      const expired = await createVehicle(prisma, catalogue, {
        data: { availabilityStatus: 'RESERVED', reservedUntil: new Date(Date.now() - 60_000) },
      });
      const current = await createVehicle(prisma, catalogue, {
        data: { availabilityStatus: 'RESERVED', reservedUntil: new Date(Date.now() + DAY) },
      });

      const released = await app.get(ReservationExpiryService).expireReservations();

      expect(released.map((v) => v.id)).toEqual([expired.id]);
      const after = await prisma.vehicle.findMany({ orderBy: { stockNumber: 'asc' } });
      expect(after.find((v) => v.id === expired.id)).toMatchObject({
        availabilityStatus: 'AVAILABLE',
        reservedUntil: null,
      });
      expect(after.find((v) => v.id === current.id)?.availabilityStatus).toBe('RESERVED');

      const [entry] = await audit('vehicle.reservation_expired');
      expect(entry).toMatchObject({ userId: null, entityId: expired.id });

      const [mail] = app.get(MailService).outbox;
      expect(mail?.to).toEqual(['inventory_manager@omooye.test']);
      expect(mail?.subject).toContain('Reservation ended');

      // A second run finds nothing to do.
      expect(await app.get(ReservationExpiryService).expireReservations()).toEqual([]);
    });
  });
});
