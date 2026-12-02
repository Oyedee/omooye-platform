/**
 * Shared values for the end-to-end tests. The admin exists only in the throwaway
 * `omooye_e2e` database, which scripts/prepare-db.mjs recreates before every run.
 */
export const ADMIN = {
  email: 'e2e-admin@omooye.test',
  password: 'e2e only: correct horse battery staple',
  name: 'E2E Admin',
};

/** Published with photos by the page-weight fixture in apps/api/prisma/fixtures. */
export const PUBLISHED_CAR = {
  title: '2022 Toyota Camry',
  slug: '2022-toyota-camry-omo-00001',
  stock: 'OMO-00001',
};

/** A seeded draft with no photos. */
export const DRAFT_CAR = { title: '2020 Lexus RX', stock: 'OMO-00002' };
