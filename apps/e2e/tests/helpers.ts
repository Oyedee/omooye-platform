import { expect, type Page } from '@playwright/test';
import { ADMIN } from '../fixtures.js';

/** Signs in through the real form and waits for the dashboard. */
export async function signIn(page: Page, next = '/admin') {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, '\\/')}$`));
}

let session: Awaited<ReturnType<ReturnType<Page['context']>['cookies']>> | null = null;

/**
 * Opens a dashboard page signed in, reusing one session between tests: the API allows only five
 * sign-ins a minute. Tests about signing in or out use `signIn`, so they never end this session.
 */
export async function openSignedIn(page: Page, path: string) {
  if (session) {
    await page.context().addCookies(session);
    await page.goto(path);
    return;
  }
  await signIn(page, path);
  session = await page.context().cookies();
}
