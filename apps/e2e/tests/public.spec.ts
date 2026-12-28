import { expect, test } from '@playwright/test';
import { PUBLISHED_CAR } from '../fixtures.js';

// Public pages on desktop and a phone-sized screen.
test('home, inventory filters and the phone menu work', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.goto('/vehicles?make=toyota');
  await expect(page.getByText(/1 car match/)).toBeVisible();
  await expect(page.getByRole('link', { name: PUBLISHED_CAR.title }).first()).toBeVisible();

  await page.goto('/vehicles?make=lexus');
  await expect(page.getByText('No cars match that search')).toBeVisible();

  if (isMobile) {
    await page.getByText('Menu', { exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Contact' })
      .last()
      .click();
    await expect(page).toHaveURL(/\/contact$/);
  }
});

test('a missing car is a 404 page', async ({ page }) => {
  const response = await page.goto('/vehicles/not-a-real-car-omo-99999');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: /can.t find that page/ })).toBeVisible();
});

test('the import calculator is in the menu and adds up a landed cost', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  if (isMobile) await page.getByText('Menu', { exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Import calculator' })
    .last()
    .click();
  await expect(page).toHaveURL(/\/import-calculator$/);

  const estimate = page.getByRole('region', { name: 'Estimated landed cost' });
  await expect(estimate).toContainText('Enter the winning bid');
  await page.getByLabel('Winning bid').fill('10,000');
  await expect(estimate).toContainText('Auction buyer fee');
  await expect(estimate).toContainText('Import duty');
  await expect(estimate).toContainText('VAT');

  await page.getByText('Dealer or owner').click();
  await expect(estimate).not.toContainText('Auction buyer fee');

  await page.getByLabel('Model year').fill('2005');
  await expect(page.getByText(/may not be allowed into Nigeria/)).toBeVisible();

  await page.getByLabel('Car price').fill('ten');
  await expect(estimate).toContainText('Correct the highlighted fields');
});
