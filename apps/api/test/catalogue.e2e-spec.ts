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
  seedCatalogue,
} from './helpers.js';

describe('Categories, makes and models (VEH-013, VEH-014)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  let superAdmin: string;
  let manager: string;
  const http = () => request(app.getHttpServer());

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
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    manager = await loginAs(app, 'inventory_manager@omooye.test');
  });

  it('lists active categories publicly with a count of vehicles on sale', async () => {
    await createVehicle(prisma, catalogue, { data: { listingStatus: 'PUBLISHED' } });
    await createVehicle(prisma, catalogue); // draft: not counted
    await prisma.vehicleCategory.create({ data: { name: 'Old', slug: 'old', isActive: false } });

    const { body } = await http().get('/api/v1/categories').expect(200);
    expect(body.data).toEqual([expect.objectContaining({ slug: 'cars', vehicleCount: 1 })]);
    await http().get('/api/v1/categories/cars').expect(200);
    await http().get('/api/v1/categories/old').expect(404);
  });

  it('lists makes and their models publicly', async () => {
    const makes = await http().get('/api/v1/makes').expect(200);
    expect(makes.body.data.map((m: { slug: string }) => m.slug)).toEqual(['lexus', 'toyota']);

    const models = await http().get(`/api/v1/makes/${catalogue.toyota.id}/models`).expect(200);
    expect(models.body.data).toEqual([{ id: catalogue.camry.id, name: 'Camry', slug: 'camry' }]);

    const make = await http().get('/api/v1/makes/toyota').expect(200);
    expect(make.body.data.models).toHaveLength(1);
  });

  it('lets only a Super Admin create and edit, slugging names automatically', async () => {
    await http()
      .post('/api/v1/admin/categories')
      .set('Cookie', manager)
      .send({ name: 'Vans' })
      .expect(403);

    const created = await http()
      .post('/api/v1/admin/categories')
      .set('Cookie', superAdmin)
      .send({ name: 'Electric Vehicles', description: 'EVs' })
      .expect(201);
    expect(created.body.data.slug).toBe('electric-vehicles');

    await http()
      .post('/api/v1/admin/categories')
      .set('Cookie', superAdmin)
      .send({ name: 'Electric Vehicles' })
      .expect(409);

    const renamed = await http()
      .patch(`/api/v1/admin/categories/${created.body.data.id}`)
      .set('Cookie', superAdmin)
      .send({ name: 'EVs' })
      .expect(200);
    expect(renamed.body.data).toMatchObject({ name: 'EVs', slug: 'electric-vehicles' });
    expect(await prisma.auditLog.count({ where: { entityType: 'VehicleCategory' } })).toBe(2);
  });

  it('deactivates a category in use instead of deleting it', async () => {
    await createVehicle(prisma, catalogue);
    await http()
      .delete(`/api/v1/admin/categories/${catalogue.cars.id}`)
      .set('Cookie', superAdmin)
      .expect(204);
    const cars = await prisma.vehicleCategory.findUnique({ where: { id: catalogue.cars.id } });
    expect(cars?.isActive).toBe(false);

    const admin = await http().get('/api/v1/admin/categories').set('Cookie', manager).expect(200);
    expect(admin.body.data[0]).toMatchObject({ isActive: false, vehicleCount: 1 });
  });

  it('creates makes and models; a model slug is unique within its make', async () => {
    const make = await http()
      .post('/api/v1/admin/makes')
      .set('Cookie', superAdmin)
      .send({ name: 'Mercedes-Benz' })
      .expect(201);
    expect(make.body.data.slug).toBe('mercedes-benz');

    const model = { makeId: make.body.data.id, name: 'E-Class' };
    await http().post('/api/v1/admin/models').set('Cookie', superAdmin).send(model).expect(201);
    await http().post('/api/v1/admin/models').set('Cookie', superAdmin).send(model).expect(409);
    // The same name under another make is fine.
    await http()
      .post('/api/v1/admin/models')
      .set('Cookie', superAdmin)
      .send({ makeId: catalogue.toyota.id, name: 'E-Class' })
      .expect(201);

    await http()
      .patch(`/api/v1/admin/models/${catalogue.camry.id}`)
      .set('Cookie', superAdmin)
      .send({ makeId: catalogue.lexus.id })
      .expect(422);
  });
});
