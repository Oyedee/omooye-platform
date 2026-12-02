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

const DAY = 86_400_000;
const MINUTE = 60_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

describe('Dashboard analytics (ANA-001 to ANA-005, ANA-007)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let superAdmin: string;
  let manager: string;
  let rep: string;
  const http = () => request(app.getHttpServer());
  const get = (path: string, cookie = superAdmin) =>
    http().get(`/api/v1/admin/analytics/${path}`).set('Cookie', cookie);

  let camry: { id: string };
  let lexus: { id: string };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    const catalogue = await seedCatalogue(prisma);
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    await createAdmin(prisma, AdminRole.SALES_REPRESENTATIVE);
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    manager = await loginAs(app, 'inventory_manager@omooye.test');
    rep = await loginAs(app, 'sales_representative@omooye.test');

    // On sale: a Camry ($16,700) and a Lexus ($28,500, reserved).
    camry = await createVehicle(prisma, catalogue, {
      data: { listingStatus: 'PUBLISHED', publishedAt: ago(20) },
    });
    lexus = await createVehicle(prisma, catalogue, {
      data: {
        listingStatus: 'PUBLISHED',
        publishedAt: ago(10),
        availabilityStatus: 'RESERVED',
        makeId: catalogue.lexus.id,
        modelId: catalogue.rx.id,
        title: '2020 Lexus RX',
        price: '28500',
      },
    });
    await createVehicle(prisma, catalogue); // draft, not on sale

    const customer = await prisma.customer.create({
      data: { fullName: 'Ada', phone: '+2348031234567' },
    });
    const enquiry = (data: Record<string, unknown>) =>
      prisma.enquiry.create({
        data: {
          reference: `ENQ-${Math.random().toString().slice(2, 8)}`,
          customerId: customer.id,
          source: 'WEBSITE',
          message: 'Hello',
          consentAt: new Date(),
          consentVersion: '2026-12-01',
          ...data,
        },
      });
    // Three enquiries in range: first responses after 30, 90 and (none) minutes; one swap.
    const sale = await enquiry({
      vehicleId: camry.id,
      createdAt: ago(5),
      contactedAt: new Date(ago(5).getTime() + 30 * MINUTE),
      status: 'CONVERTED',
      enquiryType: 'PRICE',
    });
    await enquiry({
      vehicleId: camry.id,
      createdAt: ago(3),
      contactedAt: new Date(ago(3).getTime() + 90 * MINUTE),
      source: 'PHONE',
      enquiryType: 'INSPECTION',
      hasSwapVehicle: true,
    });
    await enquiry({ vehicleId: lexus.id, createdAt: ago(1), enquiryType: 'PRICE' });
    await enquiry({ createdAt: ago(60), enquiryType: 'GENERAL' }); // outside the default 30 days

    // Sold in range after 12 days on sale, linked to the first enquiry.
    await createVehicle(prisma, catalogue, {
      data: {
        listingStatus: 'PUBLISHED',
        availabilityStatus: 'SOLD',
        publishedAt: ago(14),
        soldAt: ago(2),
        soldEnquiryId: sale.id,
      },
    });

    // Events: 3 Camry views by two visitors on one day, 1 Lexus view, 2 WhatsApp clicks, 1 phone click.
    const event = (
      type: string,
      vehicleId: string | null,
      sessionHash: string,
      placement: string | null = 'VEHICLE_DETAIL',
    ) =>
      prisma.analyticsEvent.create({
        data: { type: type as never, vehicleId, sessionHash, placement, createdAt: ago(1) },
      });
    await event('VEHICLE_VIEW', camry.id, 'a'.repeat(64));
    await event('VEHICLE_VIEW', camry.id, 'a'.repeat(64));
    await event('VEHICLE_VIEW', camry.id, 'b'.repeat(64));
    await event('VEHICLE_VIEW', lexus.id, 'c'.repeat(64));
    await event('WHATSAPP_CLICK', camry.id, 'a'.repeat(64));
    await event('WHATSAPP_CLICK', null, 'c'.repeat(64), 'HOMEPAGE');
    await event('PHONE_CLICK', null, 'b'.repeat(64), 'CONTACT');
  });

  it('keeps reports to Super Admins, with inventory and popular vehicles for Inventory Managers', async () => {
    await get('overview', manager).expect(403);
    await get('enquiries', manager).expect(403);
    await get('inventory', manager).expect(200);
    await get('popular-vehicles', manager).expect(200);
    await get('inventory', rep).expect(403);
    await get('overview?from=2026-12-02&to=2026-11-01').expect(422);
  });

  it('summarises the PRD success metrics (ANA-007)', async () => {
    const { body } = await get('overview').expect(200);
    expect(body.data).toMatchObject({
      vehicles: { onSale: 2, reserved: 1, soldInRange: 1 },
      enquiries: { total: 3, withSwap: 1, swapShare: 0.333 },
      vehicleViews: 4,
      whatsappClicks: 2,
      phoneClicks: 1,
      visits: 3,
      salesLinkedToEnquiries: 1,
      conversionRate: 0.333,
      medianFirstResponseMinutes: 60,
      medianDaysToSell: 12,
    });
  });

  it('shows the inventory now (ANA-001)', async () => {
    const { body } = await get('inventory').expect(200);
    expect(body.data.onSale).toMatchObject({ total: 2, medianPrice: 22600 });
    expect(body.data.onSale.byMake).toHaveLength(2);
    expect(body.data.onSale.byMake).toEqual(
      expect.arrayContaining([
        { label: 'Toyota', count: 1 },
        { label: 'Lexus', count: 1 },
      ]),
    );
    expect(body.data.onSale.byPrice.map((b: { count: number }) => b.count)).toEqual([0, 1, 1, 0]);
    expect(body.data.byListingStatus).toEqual(
      expect.arrayContaining([
        { key: 'DRAFT', count: 1 },
        { key: 'PUBLISHED', count: 3 },
      ]),
    );
    expect(body.data.soldInRange).toBe(1);
  });

  it('charts enquiries per day with no gaps, by type and by vehicle (ANA-002)', async () => {
    const { body } = await get('enquiries').expect(200);
    expect(body.data.bucket).toBe('day');
    expect(body.data.series).toHaveLength(30);
    expect(body.data.series.reduce((sum: number, p: { count: number }) => sum + p.count, 0)).toBe(
      3,
    );
    expect(body.data.byType[0]).toEqual({ key: 'PRICE', count: 2 });
    expect(body.data.byVehicle[0]).toMatchObject({ vehicle: { id: camry.id }, count: 2 });
    expect(body.data.swapInterest).toBe(1);

    const longer = await get(`enquiries?from=${ago(200).toISOString().slice(0, 10)}`).expect(200);
    expect(longer.body.data.bucket).toBe('week');
  });

  it('breaks enquiries down by source with conversions, beside WhatsApp clicks (ANA-003)', async () => {
    const { body } = await get('sources').expect(200);
    expect(body.data.enquiries).toEqual([
      { key: 'WEBSITE', count: 2, converted: 1 },
      { key: 'PHONE', count: 1, converted: 0 },
    ]);
    expect(body.data.whatsappClicksByPlacement).toEqual(
      expect.arrayContaining([
        { key: 'VEHICLE_DETAIL', count: 1 },
        { key: 'HOMEPAGE', count: 1 },
      ]),
    );
  });

  it('ranks vehicles by views, clicks and enquiries (ANA-004)', async () => {
    const { body } = await get('popular-vehicles').expect(200);
    expect(body.data.vehicles[0]).toMatchObject({
      id: camry.id,
      views: 3,
      whatsappClicks: 1,
      enquiries: 2,
    });
    expect(body.data.vehicles[1]).toMatchObject({ id: lexus.id, views: 1, enquiries: 1 });
  });
});
