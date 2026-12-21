import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createAdmin, createTestApp, loginAs, resetDatabase, seedCatalogue } from './helpers.js';

describe('Admin vehicles (VEH-001 to VEH-004, VEH-015, VEH-020)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  let manager: string;
  let salesRep: string;
  const http = () => request(app.getHttpServer());

  const camryBody = () => ({
    title: 'Toyota Camry 2022',
    makeId: catalogue.toyota.id,
    modelId: catalogue.camry.id,
    categoryId: catalogue.cars.id,
    year: 2022,
    price: 16700,
    priceNegotiable: true,
    priceIncludes: ['CUSTOMS_DUTY', 'REGISTRATION'],
    condition: 'USED_CLEAN',
    source: 'AUCTION',
    vin: ' 4t1b11hk5ju123456 ',
    customsStatus: 'CLEARED',
    registrationStatus: 'REGISTERED',
    platesIncluded: true,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    mileage: 32000,
    mileageUnit: 'MI',
    exteriorColor: 'Black',
    interiorColor: 'Cream',
    description: 'Well-maintained Toyota Camry.',
    features: ['Leather seats', 'Reverse camera'],
    specifications: { engineCapacity: '2.5L', doors: 4 },
    videoUrl: 'https://www.youtube.com/watch?v=example',
  });

  const createCamry = (overrides: Record<string, unknown> = {}) =>
    http()
      .post('/api/v1/admin/vehicles')
      .set('Cookie', manager)
      .send({ ...camryBody(), ...overrides });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    catalogue = await seedCatalogue(prisma);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE);
    manager = await loginAs(app, 'inventory_manager@omooye.test');
    salesRep = await loginAs(app, 'sales_representative@omooye.test');
  });

  it('clears optional fields sent as null', async () => {
    const { body } = await createCamry().expect(201);
    const { body: updated } = await http()
      .patch(`/api/v1/admin/vehicles/${body.data.id}`)
      .set('Cookie', manager)
      .send({ mileage: null, exteriorColor: null, videoUrl: null, source: null })
      .expect(200);
    expect(updated.data).toMatchObject({
      mileage: null,
      exteriorColor: null,
      videoUrl: null,
      source: null,
    });
  });

  describe('access', () => {
    it('requires a session', async () => {
      await http().get('/api/v1/admin/vehicles').expect(401);
    });

    it('lets sales representatives read but not create or edit', async () => {
      await http().get('/api/v1/admin/vehicles').set('Cookie', salesRep).expect(200);
      await http()
        .post('/api/v1/admin/vehicles')
        .set('Cookie', salesRep)
        .send(camryBody())
        .expect(403, { success: false, message: 'You do not have permission to do this' });

      const { body } = await createCamry().expect(201);
      await http()
        .patch(`/api/v1/admin/vehicles/${body.data.id}`)
        .set('Cookie', salesRep)
        .send({ price: 1 })
        .expect(403);
    });
  });

  describe('create', () => {
    it('creates a draft in USD with a generated stock number, slug and audit entry', async () => {
      const { body } = await createCamry().expect(201);

      expect(body.success).toBe(true);
      expect(body.message).toBe('Vehicle created');
      expect(body.data).toMatchObject({
        stockNumber: 'OMO-00001',
        slug: '2022-toyota-camry-omo-00001',
        price: 16700,
        currency: 'USD',
        priceNegotiable: true,
        priceIncludes: ['CUSTOMS_DUTY', 'REGISTRATION'],
        condition: 'USED_CLEAN',
        source: 'AUCTION',
        vin: '4T1B11HK5JU123456',
        customsStatus: 'CLEARED',
        registrationStatus: 'REGISTERED',
        mileage: 32000,
        mileageUnit: 'MI',
        listingStatus: 'DRAFT',
        availabilityStatus: 'AVAILABLE',
        make: { name: 'Toyota', slug: 'toyota' },
        model: { name: 'Camry', slug: 'camry' },
        createdBy: { name: 'Test INVENTORY_MANAGER' },
      });

      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'vehicle.created' },
      });
      expect(audit).toMatchObject({ entityType: 'Vehicle', entityId: body.data.id });

      const second = await createCamry().expect(201);
      expect(second.body.data.stockNumber).toBe('OMO-00002');
    });

    it('rejects a model that does not belong to the make', async () => {
      const { body } = await createCamry({ modelId: catalogue.rx.id }).expect(422);
      expect(body).toEqual({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'modelId', message: 'Model does not belong to the selected make' }],
      });
      expect(await prisma.vehicle.count()).toBe(0);
    });

    it.each([
      ['a zero price', { price: 0 }, 'price', 'Price must be greater than zero'],
      [
        'a client-set stock number',
        { stockNumber: 'X-1' },
        'stockNumber',
        'property stockNumber should not exist',
      ],
      [
        'a client-set currency',
        { currency: 'NGN' },
        'currency',
        'property currency should not exist',
      ],
      ['an unknown customs status', { customsStatus: 'MAYBE' }, 'customsStatus', undefined],
      [
        'a non-YouTube video link',
        { videoUrl: 'https://example.com/v' },
        'videoUrl',
        'Video must be an https YouTube or Instagram link',
      ],
      ['an unknown price inclusion', { priceIncludes: ['FUEL'] }, 'priceIncludes', undefined],
    ])('rejects %s', async (_case, overrides, field, message) => {
      const { body } = await createCamry(overrides).expect(422);
      const error = body.errors.find((e: { field: string }) => e.field === field);
      expect(error).toBeDefined();
      if (message) expect(error.message).toBe(message);
    });

    it('lets a draft be saved without a VIN', async () => {
      const { vin: _vin, ...withoutVin } = camryBody();
      const { body } = await http()
        .post('/api/v1/admin/vehicles')
        .set('Cookie', manager)
        .send(withoutVin)
        .expect(201);
      expect(body.data.vin).toBeNull();
    });
  });

  describe('read', () => {
    it('returns one vehicle with its full VIN, or 404', async () => {
      const created = await createCamry().expect(201);
      const { body } = await http()
        .get(`/api/v1/admin/vehicles/${created.body.data.id}`)
        .set('Cookie', salesRep)
        .expect(200);
      expect(body.data.vin).toBe('4T1B11HK5JU123456');

      await http()
        .get('/api/v1/admin/vehicles/2f1c9a3e-8b7d-4c6a-9e5f-1a2b3c4d5e6f')
        .set('Cookie', salesRep)
        .expect(404, { success: false, message: 'Vehicle not found' });
    });

    it('lists, paginates, searches and filters', async () => {
      await createCamry().expect(201);
      await createCamry({
        title: 'Lexus RX 2020',
        makeId: catalogue.lexus.id,
        modelId: catalogue.rx.id,
      }).expect(201);
      await createCamry({ title: 'Toyota Camry 2018', year: 2018 }).expect(201);

      const page = await http()
        .get('/api/v1/admin/vehicles?page=1&limit=2')
        .set('Cookie', manager)
        .expect(200);
      expect(page.body.data).toHaveLength(2);
      expect(page.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
      expect(page.body.data[0].stockNumber).toBe('OMO-00003');

      const search = await http()
        .get('/api/v1/admin/vehicles?search=lexus')
        .set('Cookie', manager)
        .expect(200);
      expect(search.body.data.map((v: { title: string }) => v.title)).toEqual(['Lexus RX 2020']);

      const byStock = await http()
        .get('/api/v1/admin/vehicles?search=omo-00001')
        .set('Cookie', manager)
        .expect(200);
      expect(byStock.body.meta.total).toBe(1);

      const published = await http()
        .get('/api/v1/admin/vehicles?listingStatus=PUBLISHED')
        .set('Cookie', manager)
        .expect(200);
      expect(published.body.meta.total).toBe(0);

      await http().get('/api/v1/admin/vehicles?limit=500').set('Cookie', manager).expect(422);
    });
  });

  describe('update', () => {
    it('updates fields, keeps the slug and records what changed', async () => {
      const created = await createCamry().expect(201);
      const id = created.body.data.id;

      const { body } = await http()
        .patch(`/api/v1/admin/vehicles/${id}`)
        .set('Cookie', manager)
        .send({ price: 15900.5, title: 'Toyota Camry SE 2022' })
        .expect(200);
      expect(body.data).toMatchObject({
        price: 15900.5,
        title: 'Toyota Camry SE 2022',
        slug: '2022-toyota-camry-omo-00001',
      });

      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'vehicle.updated' },
      });
      expect(audit.metadata).toMatchObject({ changed: ['price', 'title'] });
    });

    it('checks make and model together when either changes', async () => {
      const created = await createCamry().expect(201);
      await http()
        .patch(`/api/v1/admin/vehicles/${created.body.data.id}`)
        .set('Cookie', manager)
        .send({ modelId: catalogue.rx.id })
        .expect(422);
    });

    it('refuses to edit an archived vehicle', async () => {
      const created = await createCamry().expect(201);
      await prisma.vehicle.update({
        where: { id: created.body.data.id },
        data: { listingStatus: 'ARCHIVED', archivedAt: new Date() },
      });
      await http()
        .patch(`/api/v1/admin/vehicles/${created.body.data.id}`)
        .set('Cookie', manager)
        .send({ price: 1 })
        .expect(409, { success: false, message: 'Restore this vehicle before editing it' });
    });
  });
});
