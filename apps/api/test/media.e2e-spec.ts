import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createAdmin,
  createTestApp,
  createVehicle,
  type FakeCloudinary,
  loginAs,
  resetDatabase,
  seedCatalogue,
} from './helpers.js';

describe('Vehicle media (MED-002 to MED-008)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cloudinary: FakeCloudinary;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  let manager: string;
  let salesRep: string;
  const http = () => request(app.getHttpServer());
  const images = (id: string) => `/api/v1/admin/vehicles/${id}/images`;
  const folder = (id: string) => `omooye/vehicles/${id}`;

  const attach = (vehicleId: string, publicId: string, altText?: string) =>
    http().post(images(vehicleId)).set('Cookie', manager).send({ publicId, altText });

  beforeAll(async () => {
    ({ app, prisma, cloudinary } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    cloudinary.assets.clear();
    cloudinary.destroyed.length = 0;
    catalogue = await seedCatalogue(prisma);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE);
    manager = await loginAs(app, 'inventory_manager@omooye.test');
    salesRep = await loginAs(app, 'sales_representative@omooye.test');
  });

  it("signs uploads into the vehicle's own folder with an alt-text suggestion", async () => {
    const vehicle = await createVehicle(prisma, catalogue);
    const { body } = await http()
      .post('/api/v1/admin/media/signature')
      .set('Cookie', manager)
      .send({ vehicleId: vehicle.id })
      .expect(200);
    expect(body.data).toMatchObject({
      folder: folder(vehicle.id),
      allowedFormats: 'jpg,jpeg,png,webp',
      signature: 'signed',
      altTextSuggestion: '2022 Toyota Camry – ',
    });

    await http()
      .post('/api/v1/admin/media/signature')
      .set('Cookie', salesRep)
      .send({ vehicleId: vehicle.id })
      .expect(403);
  });

  it('attaches verified uploads; the first becomes primary and the URL comes from Cloudinary', async () => {
    const vehicle = await createVehicle(prisma, catalogue);
    const first = cloudinary.upload(`${folder(vehicle.id)}/front`);
    cloudinary.upload(`${folder(vehicle.id)}/rear`);

    const one = await attach(vehicle.id, first.publicId, '2022 Toyota Camry – front').expect(201);
    expect(one.body.data.images).toEqual([
      expect.objectContaining({
        imageUrl: first.secureUrl,
        thumbnailUrl: expect.stringContaining('/upload/f_auto,q_auto,w_400/'),
        altText: '2022 Toyota Camry – front',
        isPrimary: true,
        sortOrder: 0,
      }),
    ]);

    const two = await attach(vehicle.id, `${folder(vehicle.id)}/rear`).expect(201);
    expect(two.body.data.images[1]).toMatchObject({
      isPrimary: false,
      sortOrder: 1,
      altText: '2022 Toyota Camry',
    });

    await attach(vehicle.id, first.publicId).expect(409);
    expect(await prisma.auditLog.count({ where: { action: 'vehicle.image_added' } })).toBe(2);
  });

  it("refuses uploads from another vehicle's folder or missing on Cloudinary", async () => {
    const vehicle = await createVehicle(prisma, catalogue);
    const other = await createVehicle(prisma, catalogue);
    cloudinary.upload(`${folder(other.id)}/front`);

    await attach(vehicle.id, `${folder(other.id)}/front`).expect(422);
    await attach(vehicle.id, `${folder(vehicle.id)}/never-uploaded`).expect(422);
  });

  it('deletes and refuses files of the wrong type or size', async () => {
    const vehicle = await createVehicle(prisma, catalogue);
    const gif = cloudinary.upload(`${folder(vehicle.id)}/anim`, { format: 'gif' });
    const huge = cloudinary.upload(`${folder(vehicle.id)}/huge`, { bytes: 20 * 1024 * 1024 });

    const a = await attach(vehicle.id, gif.publicId).expect(422);
    expect(a.body.errors[0].message).toBe('Images must be JPG, PNG or WebP');
    await attach(vehicle.id, huge.publicId).expect(422);
    expect(cloudinary.destroyed).toEqual([gif.publicId, huge.publicId]);
  });

  it('reorders when given every image exactly once', async () => {
    const vehicle = await createVehicle(prisma, catalogue, { images: 3 });
    const ids = (
      await prisma.vehicleImage.findMany({
        where: { vehicleId: vehicle.id },
        orderBy: { sortOrder: 'asc' },
      })
    ).map((i) => i.id);

    await http()
      .patch(`${images(vehicle.id)}/reorder`)
      .set('Cookie', manager)
      .send({ imageIds: ids.slice(0, 2) })
      .expect(422);

    const reversed = [...ids].reverse();
    const { body } = await http()
      .patch(`${images(vehicle.id)}/reorder`)
      .set('Cookie', manager)
      .send({ imageIds: reversed })
      .expect(200);
    expect(body.data.images.map((i: { id: string }) => i.id)).toEqual(reversed);
  });

  it('moves the primary flag', async () => {
    const vehicle = await createVehicle(prisma, catalogue, { images: 2 });
    const [, second] = await prisma.vehicleImage.findMany({
      where: { vehicleId: vehicle.id },
      orderBy: { sortOrder: 'asc' },
    });

    const { body } = await http()
      .patch(`${images(vehicle.id)}/${second!.id}/primary`)
      .set('Cookie', manager)
      .expect(200);
    expect(body.data.images.filter((i: { isPrimary: boolean }) => i.isPrimary)).toEqual([
      expect.objectContaining({ id: second!.id }),
    ]);
  });

  it('removes an image, promotes the next primary and deletes the file', async () => {
    const vehicle = await createVehicle(prisma, catalogue, { images: 2 });
    const [first, second] = await prisma.vehicleImage.findMany({
      where: { vehicleId: vehicle.id },
      orderBy: { sortOrder: 'asc' },
    });

    const { body } = await http()
      .delete(`${images(vehicle.id)}/${first!.id}`)
      .set('Cookie', manager)
      .expect(200);
    expect(body.data.images).toEqual([
      expect.objectContaining({ id: second!.id, isPrimary: true }),
    ]);
    expect(cloudinary.destroyed).toEqual([first!.publicId]);
  });

  it("keeps a published vehicle's last image, and locks archived vehicles", async () => {
    const live = await createVehicle(prisma, catalogue, {
      images: 1,
      data: { listingStatus: 'PUBLISHED' },
    });
    const [only] = await prisma.vehicleImage.findMany({ where: { vehicleId: live.id } });
    await http()
      .delete(`${images(live.id)}/${only!.id}`)
      .set('Cookie', manager)
      .expect(422);

    const archived = await createVehicle(prisma, catalogue, {
      data: { listingStatus: 'ARCHIVED' },
    });
    await http()
      .post('/api/v1/admin/media/signature')
      .set('Cookie', manager)
      .send({ vehicleId: archived.id })
      .expect(409);
  });
});
