import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { hashPassword } from '../src/auth/password.js';
import { configureApp } from '../src/configure-app.js';
import { AdminRole } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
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
