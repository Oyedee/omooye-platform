import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createTestApp,
  createVehicle,
  resetDatabase,
  resetRateLimits,
  seedCatalogue,
} from './helpers.js';

describe('Analytics events (ENQ-009, AM-11)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  const http = () => request(app.getHttpServer());
  const visitorId = 'visitor_0123456789abcdef';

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
  });

  it('records a WhatsApp click as an event, never an enquiry, without IPs or query strings', async () => {
    const vehicle = await createVehicle(prisma, catalogue, {
      data: { listingStatus: 'PUBLISHED' },
    });
    await http()
      .post('/api/v1/analytics/events')
      .send({
        type: 'WHATSAPP_CLICK',
        vehicleId: vehicle.id,
        placement: 'VEHICLE_DETAIL',
        visitorId,
        path: `/vehicles/${vehicle.slug}?utm_source=x`,
        referrer: 'https://www.google.com/search?q=camry',
      })
      .expect(204);

    const [event] = await prisma.analyticsEvent.findMany();
    expect(event).toMatchObject({
      type: 'WHATSAPP_CLICK',
      placement: 'VEHICLE_DETAIL',
      path: `/vehicles/${vehicle.slug}`,
      referrer: 'https://www.google.com/search',
    });
    expect(event?.sessionHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(event)).not.toContain(visitorId);
    expect(await prisma.enquiry.count()).toBe(0);
  });

  it('needs a published vehicle for views and validates placement', async () => {
    const draft = await createVehicle(prisma, catalogue);
    const send = (body: Record<string, unknown>) =>
      http()
        .post('/api/v1/analytics/events')
        .send({ visitorId, ...body });
    await send({ type: 'VEHICLE_VIEW' }).expect(422);
    await send({ type: 'VEHICLE_VIEW', vehicleId: draft.id }).expect(422);
    await send({ type: 'PHONE_CLICK', placement: 'FOOTER' }).expect(422);
    await send({ type: 'PHONE_CLICK', placement: 'CONTACT' }).expect(204);
  });
});
