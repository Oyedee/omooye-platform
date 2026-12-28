import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminRole } from '../src/generated/prisma/client.js';
import { MailService } from '../src/mail/mail.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { AdminSettingsService } from '../src/settings/admin-settings.service.js';
import { createAdmin, createTestApp, loginAs, resetDatabase } from './helpers.js';

const DAY = 86_400_000;

describe('Content management (CMS-001 to CMS-008)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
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
    await createAdmin(prisma, AdminRole.SUPER_ADMIN);
    await createAdmin(prisma, AdminRole.INVENTORY_MANAGER);
    superAdmin = await loginAs(app, 'super_admin@omooye.test');
    manager = await loginAs(app, 'inventory_manager@omooye.test');
    app.get(MailService).outbox.length = 0;
  });

  describe('settings', () => {
    const patch = (cookie: string, body: Record<string, unknown>) =>
      http().patch('/api/v1/admin/settings').set('Cookie', cookie).send(body);

    it('lets only a Super Admin read and change them', async () => {
      await http().get('/api/v1/admin/settings').set('Cookie', manager).expect(403);
      await patch(manager, { dealershipName: 'X' }).expect(403);
      await http().get('/api/v1/admin/settings').set('Cookie', superAdmin).expect(200);
    });

    it('saves contact details, hours, social links, hero and about text, and shows them publicly', async () => {
      const { body } = await patch(superAdmin, {
        whatsappNumber: '0803 123 4567',
        email: 'Sales@OmoOye.example',
        businessHours: [
          { label: 'Mon–Fri', hours: '9am–6pm' },
          { label: 'Sat', hours: '10am–4pm' },
        ],
        socialLinks: { instagram: 'https://instagram.com/omooye', facebook: '' },
        homepageHero: { headline: 'Cars from the USA', subheadline: 'Delivered to Lagos.' },
        aboutText: 'We buy at Copart, IAA and Manheim and ship to Nigeria.',
      }).expect(200);
      expect(body.data).toMatchObject({
        whatsappNumber: '+2348031234567',
        email: 'sales@omooye.example',
        socialLinks: { instagram: 'https://instagram.com/omooye' },
      });

      const pub = await http().get('/api/v1/settings/public').expect(200);
      expect(pub.body.data).toMatchObject({
        whatsappNumber: '+2348031234567',
        businessHours: [
          { label: 'Mon–Fri', hours: '9am–6pm' },
          { label: 'Sat', hours: '10am–4pm' },
        ],
        homepageHero: { headline: 'Cars from the USA' },
        aboutText: 'We buy at Copart, IAA and Manheim and ship to Nigeria.',
      });
      expect(pub.body.data.socialLinks).toEqual({ instagram: 'https://instagram.com/omooye' });

      // null clears; audited once per save
      await patch(superAdmin, { whatsappNumber: null }).expect(200);
      expect((await http().get('/api/v1/settings/public')).body.data.whatsappNumber).toBeNull();
      expect(await prisma.auditLog.count({ where: { action: 'settings.updated' } })).toBe(2);
    });

    it('shows "Enterprise" in italics under the logo until a Super Admin changes it', async () => {
      const subtitle = async () =>
        (await http().get('/api/v1/settings/public')).body.data.logoSubtitle;
      expect(await subtitle()).toEqual({ text: 'Enterprise', italic: true });

      await patch(superAdmin, { logoSubtitle: { text: ' Enterprise LLC ', italic: false } }).expect(
        200,
      );
      expect(await subtitle()).toEqual({ text: 'Enterprise LLC', italic: false });

      await patch(superAdmin, { logoSubtitle: null }).expect(200);
      expect(await subtitle()).toEqual({ text: 'Enterprise', italic: true });
    });

    it('serves default import rates until a Super Admin saves their own', async () => {
      const rates = async () =>
        (await http().get('/api/v1/settings/import-rates').expect(200)).body.data.rates;
      const defaults = await rates();
      expect(defaults).toMatchObject({ dutyPercent: 20, levyUsedPercent: 5, serviceFee: 0 });

      await patch(manager, { importRates: { ...defaults, serviceFee: 500 } }).expect(403);
      const saved = await patch(superAdmin, {
        importRates: { ...defaults, levyUsedPercent: 10, serviceFee: 500 },
      }).expect(200);
      expect(saved.body.data.importRates.serviceFee).toBe(500);
      expect(await rates()).toEqual({ ...defaults, levyUsedPercent: 10, serviceFee: 500 });

      await patch(superAdmin, { importRates: null }).expect(200);
      expect(await rates()).toEqual(defaults);
    });

    it('rejects import rates that are missing, out of range or out of order', async () => {
      const defaults = (await http().get('/api/v1/settings/import-rates')).body.data.rates;
      const fields = async (change: Record<string, unknown>) =>
        (
          await patch(superAdmin, { importRates: { ...defaults, ...change } }).expect(422)
        ).body.errors.map((e: { field: string }) => e.field);
      expect(await fields({ dutyPercent: 101 })).toEqual(['importRates.dutyPercent']);
      expect(await fields({ terminalFee: null })).toEqual(['importRates.terminalFee']);
      expect(await fields({ trucking: { ...defaults.trucking, under500: -1 } })).toEqual([
        'importRates.trucking.under500',
      ]);
      expect(
        await fields({
          auctionBidFees: [
            { from: 0, fee: 0 },
            { from: 500, fee: 65 },
            { from: 100, fee: 50 },
          ],
        }),
      ).toEqual(['importRates.auctionBidFees']);
    });

    it('rejects bad values with field errors', async () => {
      const fields = async (body: Record<string, unknown>) =>
        (await patch(superAdmin, body).expect(422)).body.errors.map(
          (e: { field: string }) => e.field,
        );
      expect(await fields({ whatsappNumber: '12' })).toEqual(['whatsappNumber']);
      expect(await fields({ logoSubtitle: { text: '', italic: true } })).toEqual([
        'logoSubtitle.text',
      ]);
      expect(await fields({ usdRate: 1.6 })).toEqual(['usdRate']);
      expect(await fields({ socialLinks: { instagram: 'http://insecure.example' } })).toEqual([
        'socialLinks.instagram',
      ]);
      expect(await fields({ privacyPolicyVersion: '2030-01-01' })).toEqual([
        'privacyPolicyVersion',
      ]);
    });
  });

  describe('exchange rate (CMS-008, AM-18)', () => {
    it('records who set it, audits the change and shows NGN prices for 7 days', async () => {
      const status = await http()
        .get('/api/v1/admin/settings/usd-rate')
        .set('Cookie', manager)
        .expect(200);
      expect(status.body.data).toMatchObject({ rate: null, stale: true });

      await http()
        .patch('/api/v1/admin/settings')
        .set('Cookie', superAdmin)
        .send({ usdRate: 1580 })
        .expect(200);
      await http()
        .patch('/api/v1/admin/settings')
        .set('Cookie', superAdmin)
        .send({ usdRate: 1600 })
        .expect(200);

      const now = await http()
        .get('/api/v1/admin/settings/usd-rate')
        .set('Cookie', manager)
        .expect(200);
      expect(now.body.data).toMatchObject({
        rate: 1600,
        stale: false,
        setBy: { name: 'Test SUPER_ADMIN' },
      });
      expect((await http().get('/api/v1/settings/public')).body.data.usdRate.rate).toBe(1600);

      const history = await http()
        .get('/api/v1/admin/settings/usd-rate/history')
        .set('Cookie', superAdmin)
        .expect(200);
      expect(history.body.data.map((h: { rate: number }) => h.rate)).toEqual([1600, 1580]);
      const [entry] = await prisma.auditLog.findMany({
        where: { action: 'settings.usd_rate_changed' },
        orderBy: { createdAt: 'desc' },
      });
      expect(entry?.metadata).toEqual({ from: 1580, to: 1600 });
    });

    it('emails Super Admins once when the rate goes stale', async () => {
      await http()
        .patch('/api/v1/admin/settings')
        .set('Cookie', superAdmin)
        .send({ usdRate: 1600 })
        .expect(200);
      const job = app.get(AdminSettingsService);
      expect(await job.checkStaleRate()).toBe(false);

      const later = new Date(Date.now() + 8 * DAY);
      expect(await job.checkStaleRate(later)).toBe(true);
      expect(await job.checkStaleRate(later)).toBe(false);
      const outbox = app.get(MailService).outbox;
      expect(outbox).toHaveLength(1);
      expect(outbox[0]).toMatchObject({ to: ['super_admin@omooye.test'] });
      expect(outbox[0]!.subject).toContain('exchange rate');

      // A new rate resets the reminder.
      await http()
        .patch('/api/v1/admin/settings')
        .set('Cookie', superAdmin)
        .send({ usdRate: 1610 })
        .expect(200);
      expect(await job.checkStaleRate(new Date(Date.now() + 9 * DAY))).toBe(true);
    });
  });

  describe('FAQs and testimonials (CMS-003, CMS-004, CMS-007)', () => {
    it('creates, publishes, reorders and deletes FAQs; the public sees published ones in order', async () => {
      const create = (question: string, isPublished = true) =>
        http()
          .post('/api/v1/admin/faqs')
          .set('Cookie', superAdmin)
          .send({ question, answer: 'Answer text.', isPublished })
          .expect(201);
      const a = (await create('How long does shipping take?')).body.data;
      const b = (await create('Do you clear customs?')).body.data;
      const c = (await create('Draft question?', false)).body.data;
      await http()
        .post('/api/v1/admin/faqs')
        .set('Cookie', manager)
        .send({ question: 'Nope?', answer: 'Nope.' })
        .expect(403);

      const pub = async () =>
        (await http().get('/api/v1/faqs').expect(200)).body.data.map((f: { id: string }) => f.id);
      expect(await pub()).toEqual([a.id, b.id]);

      await http()
        .patch('/api/v1/admin/faqs/reorder')
        .set('Cookie', superAdmin)
        .send({ ids: [c.id, b.id, a.id] })
        .expect(200);
      await http()
        .patch(`/api/v1/admin/faqs/${c.id}`)
        .set('Cookie', superAdmin)
        .send({ isPublished: true })
        .expect(200);
      expect(await pub()).toEqual([c.id, b.id, a.id]);

      await http()
        .patch('/api/v1/admin/faqs/reorder')
        .set('Cookie', superAdmin)
        .send({ ids: [a.id] })
        .expect(422);
      await http().delete(`/api/v1/admin/faqs/${b.id}`).set('Cookie', superAdmin).expect(204);
      expect(await pub()).toEqual([c.id, a.id]);
      expect(await prisma.auditLog.count({ where: { entityType: 'Faq' } })).toBe(6);
    });

    it('publishes testimonials with an optional rating', async () => {
      const { body } = await http()
        .post('/api/v1/admin/testimonials')
        .set('Cookie', superAdmin)
        .send({
          customerName: 'Chinedu, Lagos',
          content: 'My Camry arrived exactly as described.',
          rating: 5,
        })
        .expect(201);
      expect((await http().get('/api/v1/testimonials')).body.data).toEqual([]);

      await http()
        .patch(`/api/v1/admin/testimonials/${body.data.id}`)
        .set('Cookie', superAdmin)
        .send({ isPublished: true, rating: null })
        .expect(200);
      const pub = await http().get('/api/v1/testimonials').expect(200);
      expect(pub.body.data).toEqual([
        {
          id: body.data.id,
          customerName: 'Chinedu, Lagos',
          content: 'My Camry arrived exactly as described.',
          rating: null,
        },
      ]);
      await http()
        .post('/api/v1/admin/testimonials')
        .set('Cookie', superAdmin)
        .send({ customerName: 'A', content: 'Too short', rating: 6 })
        .expect(422);
    });
  });
});
