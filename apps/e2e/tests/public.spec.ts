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
