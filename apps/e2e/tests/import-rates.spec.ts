import { expect, test } from '@playwright/test';
import { openSignedIn } from './helpers.js';

test('a Super Admin changes the import rates, and mistakes are pointed out', async ({ page }) => {
  await openSignedIn(page, '/admin/import-rates');
  const charge = page.getByLabel('Flat charge ($)');
  const duty = page.getByLabel('Import duty (%)');
  await expect(charge).toHaveValue('0');

  await duty.fill('200');
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(page.getByText('Enter a percentage from 0 to 100')).toBeVisible();

  await duty.fill('20');
  await charge.fill('500');
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.reload();
  await expect(charge).toHaveValue('500');

  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Use the defaults' }).click();
  await expect(charge).toHaveValue('0');
});
