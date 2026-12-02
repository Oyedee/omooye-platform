import { expect, test } from '@playwright/test';
import { ADMIN } from '../fixtures.js';
import { signIn } from './helpers.js';

// QA-004: admin authentication.
test.describe('Dashboard sign-in', () => {
  test('sends signed-out visitors to sign in, then back where they were going', async ({
    page,
  }) => {
    await page.goto('/admin/enquiries');
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fenquiries/);
    await signIn(page, '/admin/enquiries');
    await expect(page.getByRole('heading', { name: 'Enquiries' })).toBeVisible();
  });

  test('refuses a wrong password without saying which part was wrong', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Password').fill('not the password at all');
    await page.getByRole('button', { name: 'Sign in' }).click();
    // Next.js's route announcer is also an alert, so match on the text.
    await expect(
      page.getByRole('alert').filter({ hasText: 'Email or password is incorrect' }),
    ).toBeVisible();
  });

  test('signs out and protects the dashboard again', async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole('heading', { name: /Welcome/ })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto('/admin/vehicles');
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
