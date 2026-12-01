import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getStorageToken, type ThrottlerStorageService } from '@nestjs/throttler';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { hashPassword } from '../src/auth/password.js';
import { configureApp } from '../src/configure-app.js';
import { AdminRole } from '../src/generated/prisma/client.js';
import type { CloudinaryAsset } from '../src/media/cloudinary.service.js';
import { CloudinaryService } from '../src/media/cloudinary.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { formatStockNumber } from '../src/vehicles/vehicle-identifiers.js';

/** Stands in for Cloudinary: tests put assets in `assets` and read deletions from `destroyed`. */
export class FakeCloudinary {
  readonly assets = new Map<string, CloudinaryAsset>();
  readonly destroyed: string[] = [];

  signUpload(params: Record<string, string | number>) {
    return {
      uploadUrl: 'https://api.cloudinary.com/v1_1/test/image/upload',
      cloudName: 'test',
      apiKey: 'key',
      timestamp: Number(params.timestamp),
      signature: 'signed',
    };
  }

  /** Pretends the browser uploaded a file. */
  upload(publicId: string, overrides: Partial<CloudinaryAsset> = {}): CloudinaryAsset {
    const asset = {
      publicId,
      secureUrl: `https://res.cloudinary.com/test/image/upload/v1/${publicId}.jpg`,
      format: 'jpg',
      bytes: 400_000,
      width: 1600,
      height: 1200,
      ...overrides,
    };
    this.assets.set(publicId, asset);
    return asset;
  }

  async getAsset(publicId: string) {
    return this.assets.get(publicId) ?? null;
  }

  async destroy(publicId: string) {
    this.destroyed.push(publicId);
    this.assets.delete(publicId);
  }
}

export async function createTestApp() {
  const cloudinary = new FakeCloudinary();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CloudinaryService)
    .useValue(cloudinary)
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService), cloudinary };
}

const TABLES = [
  'audit_logs',
  'analytics_events',
  'enquiry_notes',
  'enquiries',
  'customers',
  'vehicle_images',
  'vehicles',
  'vehicle_models',
  'vehicle_makes',
  'vehicle_categories',
  'admin_sessions',
  'password_reset_tokens',
  'admin_users',
  'site_settings',
  'testimonials',
  'faqs',
];

export async function resetDatabase(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.join(', ')} CASCADE`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE vehicle_stock_number_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE enquiry_reference_seq RESTART WITH 1`);
}

export async function seedCatalogue(prisma: PrismaService) {
  const cars = await prisma.vehicleCategory.create({ data: { name: 'Cars', slug: 'cars' } });
  const toyota = await prisma.vehicleMake.create({ data: { name: 'Toyota', slug: 'toyota' } });
  const lexus = await prisma.vehicleMake.create({ data: { name: 'Lexus', slug: 'lexus' } });
  const camry = await prisma.vehicleModel.create({
    data: { makeId: toyota.id, name: 'Camry', slug: 'camry' },
  });
  const rx = await prisma.vehicleModel.create({
    data: { makeId: lexus.id, name: 'RX', slug: 'rx' },
  });
  return { cars, toyota, lexus, camry, rx };
}

export const TEST_PASSWORD = 'correct horse battery staple';

export async function createAdmin(
  prisma: PrismaService,
  role: AdminRole = AdminRole.SUPER_ADMIN,
  overrides: { email?: string; isActive?: boolean } = {},
) {
  return prisma.adminUser.create({
    data: {
      name: `Test ${role}`,
      email: overrides.email ?? `${role.toLowerCase()}@omooye.test`,
      role,
      isActive: overrides.isActive ?? true,
      passwordHash: await hashPassword(TEST_PASSWORD),
    },
  });
}

/**
 * Signs in through AuthService (the same code the login endpoint runs) and returns the
 * session cookie. Skips HTTP so suites aren't throttled by the five-a-minute login limit.
 */
export async function loginAs(app: INestApplication, email: string): Promise<string> {
  const result = await app.get(AuthService).login(email, TEST_PASSWORD, {});
  if (!result) throw new Error(`Could not sign in as ${email}`);
  return `omooye_session=${result.token}`;
}

let vehicleCounter = 0;

/**
 * A complete draft Camry written straight to the database, with `images` photos (the first
 * one primary). Fast set-up for tests that aren't about creating vehicles.
 */
export async function createVehicle(
  prisma: PrismaService,
  catalogue: Awaited<ReturnType<typeof seedCatalogue>>,
  options: { images?: number; data?: Record<string, unknown> } = {},
) {
  vehicleCounter += 1;
  const stockNumber = formatStockNumber(1000 + vehicleCounter);
  const vehicle = await prisma.vehicle.create({
    data: {
      stockNumber,
      slug: `2022-toyota-camry-${stockNumber.toLowerCase()}`,
      title: '2022 Toyota Camry',
      makeId: catalogue.toyota.id,
      modelId: catalogue.camry.id,
      categoryId: catalogue.cars.id,
      year: 2022,
      price: '16700',
      condition: 'FOREIGN_USED',
      vin: '4T1B11HK5JU123456',
      customsStatus: 'CLEARED',
      registrationStatus: 'REGISTERED',
      description: 'Well-maintained Toyota Camry.',
      ...options.data,
    },
  });
  for (let i = 0; i < (options.images ?? 0); i += 1) {
    await prisma.vehicleImage.create({
      data: {
        vehicleId: vehicle.id,
        publicId: `omooye/vehicles/${vehicle.id}/photo-${i}`,
        imageUrl: `https://res.cloudinary.com/test/image/upload/v1/photo-${i}.jpg`,
        sortOrder: i,
        isPrimary: i === 0,
      },
    });
  }
  return vehicle;
}

/**
 * Clears every rate-limit counter, so suites can call limited endpoints more than a few times.
 * The in-memory store keeps hit timestamps in a second, private map; both must go.
 */
export function resetRateLimits(app: INestApplication) {
  const storage = app.get<ThrottlerStorageService>(getStorageToken());
  storage.storage.clear();
  (storage as unknown as { hitExpirations?: Map<string, unknown> }).hitExpirations?.clear();
}
