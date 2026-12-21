import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, createVehicle, resetDatabase, seedCatalogue } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;

describe('Public vehicles and settings (VEH-005, VEH-006, VEH-016, VEH-017, AM-06, AM-18)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let catalogue: Awaited<ReturnType<typeof seedCatalogue>>;
  const http = () => request(app.getHttpServer());
  const published = (data: Record<string, unknown> = {}) =>
    createVehicle(prisma, catalogue, {
      images: 2,
      data: { listingStatus: 'PUBLISHED', publishedAt: new Date(), ...data },
    });
  const slugs = (body: { data: { slug: string }[] }) => body.data.map((v) => v.slug);

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    catalogue = await seedCatalogue(prisma);
  });

  it('lists published vehicles, sold ones last, without VINs', async () => {
    const live = await published();
    const reserved = await published({ availabilityStatus: 'RESERVED' });
    const sold = await published({ availabilityStatus: 'SOLD', soldAt: new Date() });
    await createVehicle(prisma, catalogue, { images: 1 }); // draft
    await published({ listingStatus: 'ARCHIVED' });
    await published({ listingStatus: 'UNPUBLISHED', availabilityStatus: 'SOLD' });

    const { body } = await http().get('/api/v1/vehicles').expect(200);
    expect(body.meta).toMatchObject({ total: 3, page: 1, limit: 12 });
    expect(slugs(body).slice(0, 2).sort()).toEqual([live.slug, reserved.slug].sort());
    expect(slugs(body)[2]).toBe(sold.slug);
    expect(JSON.stringify(body)).not.toContain('4T1B11HK5JU123456');
    expect(body.data[0].primaryImage).toMatchObject({ url: expect.stringContaining('cloudinary') });
  });

  it('needs no session and is not rate limited', async () => {
    for (let i = 0; i < 130; i += 1) await http().get('/api/v1/vehicles/recent').expect(200);
  });

  it('filters by make, price, year and mileage in km, and sorts by price', async () => {
    const cheap = await published({
      price: '9000',
      year: 2018,
      mileage: 30000n,
      mileageUnit: 'MI',
    }); // 48,280 km
    const dear = await published({
      price: '30000',
      year: 2022,
      mileage: 40000n,
      mileageUnit: 'KM',
    });
    const lexus = await published({
      makeId: catalogue.lexus.id,
      modelId: catalogue.rx.id,
      title: '2020 Lexus RX',
      price: '28000',
    });

    const get = async (query: string) =>
      slugs((await http().get(`/api/v1/vehicles?${query}`).expect(200)).body);

    expect(await get('make=lexus')).toEqual([lexus.slug]);
    expect(await get('make=toyota&model=camry&sort=price_asc')).toEqual([cheap.slug, dear.slug]);
    expect(await get('minPrice=10000&maxPrice=29000')).toEqual([lexus.slug]);
    expect(await get('yearFrom=2021')).toContain(dear.slug);
    // 30,000 miles is about 48,280 km: inside 45,000–50,000 km; 40,000 km is not.
    expect(await get('minMileage=45000&maxMileage=50000')).toEqual([cheap.slug]);
    expect(await get('maxMileage=45000')).toEqual([dear.slug]);
    await http().get('/api/v1/vehicles?sort=cheapest').expect(422);
  });

  it('searches by keyword, partial title and stock number', async () => {
    const camry = await published({ description: 'Leather seats and a reverse camera.' });
    const lexus = await published({
      makeId: catalogue.lexus.id,
      modelId: catalogue.rx.id,
      title: '2020 Lexus RX',
    });
    const search = async (q: string) =>
      slugs(
        (
          await http()
            .get(`/api/v1/vehicles?search=${encodeURIComponent(q)}`)
            .expect(200)
        ).body,
      );

    expect(await search('cameras')).toEqual([camry.slug]);
    expect(await search('lex')).toEqual([lexus.slug]);
    expect(await search(lexus.stockNumber)).toEqual([lexus.slug]);
  });

  it('shows the NGN equivalent only from a rate set in the last 7 days (BR-023)', async () => {
    await published();
    const price = async () => (await http().get('/api/v1/vehicles').expect(200)).body.data[0];

    expect(await price()).toMatchObject({ price: 16700, currency: 'USD', priceNgn: null });

    await prisma.siteSetting.create({
      data: { key: 'usd_rate', value: { rate: 1600, setAt: new Date().toISOString() } },
    });
    expect((await price()).priceNgn).toBe(26_700_000);
    const settings = await http().get('/api/v1/settings/public').expect(200);
    expect(settings.body.data.usdRate.rate).toBe(1600);

    await prisma.siteSetting.update({
      where: { key: 'usd_rate' },
      data: { value: { rate: 1600, setAt: new Date(Date.now() - 8 * DAY).toISOString() } },
    });
    expect((await price()).priceNgn).toBeNull();
  });

  it('serves details with the last 6 VIN characters and km mileage', async () => {
    const vehicle = await published({ mileage: 32000n, mileageUnit: 'MI' });
    const { body } = await http().get(`/api/v1/vehicles/${vehicle.slug}`).expect(200);
    expect(body.data).toMatchObject({
      vinLast6: '123456',
      mileage: 32000,
      mileageUnit: 'MI',
      mileageKm: 51499,
      customsStatus: 'CLEARED',
    });
    expect(body.data.vin).toBeUndefined();
    expect(body.data.images[0]).toMatchObject({ url: expect.any(String), alt: expect.any(String) });
  });

  it('pages through cars on sale, then sold ones', async () => {
    const soldCheap = await published({ price: '5000', availabilityStatus: 'SOLD' });
    const a = await published({ price: '9000' });
    const b = await published({ price: '8000' });
    const c = await published({ price: '7000' });
    const soldDear = await published({ price: '50000', availabilityStatus: 'SOLD' });

    const page = async (n: number) => {
      const { body } = await http()
        .get(`/api/v1/vehicles?sort=price_asc&limit=2&page=${n}`)
        .expect(200);
      expect(body.meta.total).toBe(5);
      return slugs(body);
    };
    expect(await page(1)).toEqual([c.slug, b.slug]);
    expect(await page(2)).toEqual([a.slug, soldCheap.slug]);
    expect(await page(3)).toEqual([soldDear.slug]);
  });

  it('returns 404 for drafts and archived vehicles, and keeps sold pages until archived', async () => {
    const draft = await createVehicle(prisma, catalogue, { images: 1 });
    const archived = await published({ listingStatus: 'ARCHIVED' });
    const recentSale = await published({
      availabilityStatus: 'SOLD',
      soldAt: new Date(Date.now() - 30 * DAY),
    });
    const oldSale = await published({
      availabilityStatus: 'SOLD',
      soldAt: new Date(Date.now() - 200 * DAY),
    });

    await http().get(`/api/v1/vehicles/${draft.slug}`).expect(404);
    await http().get(`/api/v1/vehicles/${archived.slug}`).expect(404);
    const sold = await http().get(`/api/v1/vehicles/${recentSale.slug}`).expect(200);
    expect(sold.body.data.availabilityStatus).toBe('SOLD');
    await http().get(`/api/v1/vehicles/${oldSale.slug}`).expect(200);
    const archivedSale = await published({ listingStatus: 'ARCHIVED', availabilityStatus: 'SOLD' });
    await http().get(`/api/v1/vehicles/${archivedSale.slug}`).expect(404);
  });

  it('features only unsold vehicles and keeps sold ones in the sitemap until archived', async () => {
    const featured = await published({ isFeatured: true });
    await published({ isFeatured: true, availabilityStatus: 'SOLD', soldAt: new Date() });
    const soldRecently = await published({
      availabilityStatus: 'SOLD',
      soldAt: new Date(Date.now() - 10 * DAY),
    });
    const soldLongAgo = await published({
      availabilityStatus: 'SOLD',
      soldAt: new Date(Date.now() - 100 * DAY),
    });

    const feat = await http().get('/api/v1/vehicles/featured').expect(200);
    expect(slugs(feat.body)).toEqual([featured.slug]);

    const map = slugs((await http().get('/api/v1/vehicles/sitemap').expect(200)).body);
    expect(map).toContain(soldRecently.slug);
    expect(map).toContain(soldLongAgo.slug);
  });

  it('suggests similar vehicles on sale, same make first', async () => {
    const camry = await published({ price: '16700' });
    const closeCamry = await published({ price: '17000' });
    const lexus = await published({
      makeId: catalogue.lexus.id,
      modelId: catalogue.rx.id,
      title: '2020 Lexus RX',
      price: '16800',
    });
    await published({ price: '16750', availabilityStatus: 'SOLD', soldAt: new Date() });

    const { body } = await http().get(`/api/v1/vehicles/similar/${camry.id}`).expect(200);
    expect(slugs(body)).toEqual([closeCamry.slug, lexus.slug]);
  });
});
