import { expect, test } from '@playwright/test';
import { PUBLISHED_CAR } from '../fixtures.js';
import { openSignedIn } from './helpers.js';

// QA-006: a visitor's enquiry reaches the dashboard and is worked on there.
test('a website enquiry reaches the dashboard and moves through its statuses', async ({ page }) => {
  await page.goto(`/vehicles/${PUBLISHED_CAR.slug}`);
  const form = page.locator('#enquire');
  await form.getByLabel(/Full name/).fill('E2E Buyer');
  await form.getByLabel(/Phone number/).fill('0803 555 0101');
  await form.getByLabel(/What is it about/).selectOption('INSPECTION');
  await form.getByLabel(/Your message/).fill('Can I see it this Saturday morning?');
  await form.getByLabel(/I agree/).check();
  await form.getByRole('button', { name: 'Send enquiry' }).click();

  const reference = form.locator('.font-mono', { hasText: /^ENQ-\d{5}$/ });
  await expect(reference).toBeVisible();
  const ref = (await reference.textContent())!.trim();

  await openSignedIn(page, '/admin/enquiries');
  await page.getByRole('link', { name: ref }).click();
  await expect(page.getByRole('heading', { name: `Enquiry ${ref}` })).toBeVisible();
  await expect(page.getByText('+2348035550101')).toBeVisible();
  await expect(page.getByText('Can I see it this Saturday morning?')).toBeVisible();

  await page.getByLabel('Status').selectOption('CONTACTED');
  await expect(page.getByText('Status: New → Contacted')).toBeVisible();
  await page.getByLabel('Add a note').fill('Booked for Saturday 10am.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Booked for Saturday 10am.')).toBeVisible();
});

test('the enquiry form explains what is missing', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Please check the highlighted fields.' }),
  ).toBeVisible();
  await expect(page.getByText('Enter your phone number')).toBeVisible();
});
