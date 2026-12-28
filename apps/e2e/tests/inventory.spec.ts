import { expect, test } from '@playwright/test';
import { DRAFT_CAR, PUBLISHED_CAR } from '../fixtures.js';
import { openSignedIn } from './helpers.js';

// QA-005: inventory management, from the dashboard to the public site.
test.describe('Inventory', () => {
  test('adds a draft vehicle, and refuses to publish it without a photo', async ({ page }) => {
    await openSignedIn(page, '/admin/vehicles/new');
    await page.getByLabel('Make').selectOption({ label: 'Honda' });
    await page.getByLabel('Model').selectOption({ label: 'Accord' });
    await page.getByLabel('Year').fill('2019');
    await page.getByLabel('Category').selectOption({ label: 'Cars' });
    await page.getByRole('button', { name: 'Use “2019 Honda Accord”' }).click();
    await page.getByLabel('Price in US dollars').fill('12500');
    await page.getByLabel('VIN or chassis number').fill('1hgcv1f30ka000001');
    await page.getByLabel('Description').fill('Clean Accord, one owner, full service history.');
    await page.getByRole('button', { name: 'Create draft' }).click();

    await expect(page.getByRole('heading', { name: '2019 Honda Accord' })).toBeVisible();
    await expect(page.getByText('OMO-00004')).toBeVisible();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Add a primary image before publishing')).toBeVisible();
  });

  test('a published car appears on the website with its documents panel', async ({ page }) => {
    await page.goto('/vehicles');
    await page.getByRole('link', { name: PUBLISHED_CAR.title }).first().click();
    await expect(page).toHaveURL(new RegExp(PUBLISHED_CAR.slug));
    await expect(page.getByRole('heading', { level: 1, name: PUBLISHED_CAR.title })).toBeVisible();
    await expect(page.getByText(`Stock ${PUBLISHED_CAR.stock}`)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Documents and price' })).toBeVisible();
    // Only the last 6 characters of the VIN are shown (VEH-016).
    await expect(page.getByText('…123456')).toBeVisible();
  });

  test('drafts stay off the website', async ({ page }) => {
    await page.goto('/vehicles');
    await expect(page.getByRole('link', { name: PUBLISHED_CAR.title }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: DRAFT_CAR.title })).toHaveCount(0);
  });
});
