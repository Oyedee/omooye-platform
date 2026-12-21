# OMO-OYE platform

Website and admin dashboard for OMO-OYE Enterprise: vehicle inventory, enquiries and WhatsApp leads. Built to PRD v1.1 and the API Specification & Engineering Backlog v1.1.

| App                   | Path       | Stack                                           | Local URL                    |
| --------------------- | ---------- | ----------------------------------------------- | ---------------------------- |
| Website and dashboard | `apps/web` | Next.js 16, React 19, Tailwind CSS 4            | http://localhost:3000        |
| API                   | `apps/api` | NestJS 12 (ES modules), Prisma 7, PostgreSQL 17 | http://localhost:4000/api/v1 |

Shared TypeScript settings live in `packages/tsconfig`. pnpm workspaces and Turborepo run the tasks.

## Requirements

- Node.js 24 (`.nvmrc`)
- pnpm 10, through Corepack: `corepack enable pnpm`
- PostgreSQL 17. On macOS: `brew install postgresql@17 && brew services start postgresql@17`

## First run

```bash
pnpm install
createdb omooye_dev
createdb omooye_test
cp apps/api/.env.example apps/api/.env        # then fill DATABASE_URL and the two secrets
cp apps/web/.env.example apps/web/.env.local
pnpm db:deploy                                 # apply migrations
pnpm db:seed                                   # categories, makes, models, settings
pnpm dev                                       # web on :3000, API on :4000
```

Check the API: `curl http://localhost:4000/api/v1/health`.

Create the first administrator (you're asked for a password of at least 12 characters):

```bash
pnpm --filter @omooye/api admin:create --email you@example.com --name "Your Name"
```

`--role` defaults to `SUPER_ADMIN`; the others are `INVENTORY_MANAGER` and `SALES_REPRESENTATIVE`.

## API so far

| Endpoint                                                                                                                                | Who                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /health`, `GET /settings/public`                                                                                                   | Public                                                                         |
| `GET /vehicles` (filters, sort, pages), `/vehicles/featured`, `/recent`, `/sitemap`, `/similar/:id`, `/vehicles/:slug`                  | Public, not rate limited; VIN masked to its last 6 characters                  |
| `POST /enquiries`                                                                                                                       | Public; 5 a minute per visitor; `Idempotency-Key` header honoured for 24 hours |
| `POST /analytics/events` (vehicle views, WhatsApp and phone clicks)                                                                     | Public; 60 a minute per visitor; stores no IP address                          |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`                                                                                 | Login is public, limited to 5 tries a minute per email                         |
| `POST /auth/forgot-password`, `POST /auth/reset-password`                                                                               | Public; 30-minute, single-use links sent by email                              |
| `GET /categories`, `GET /categories/:slug`, `GET /makes`, `GET /makes/:slug`, `GET /makes/:id/models`                                   | Public                                                                         |
| `GET /admin/vehicles`, `GET /admin/vehicles/:id`, `GET /admin/categories`, `GET /admin/makes`                                           | Any administrator                                                              |
| `POST /admin/vehicles`, `PATCH /admin/vehicles/:id`                                                                                     | Super Admin, Inventory Manager                                                 |
| `POST /admin/vehicles/:id/publish`, `unpublish`, `archive`, `restore`                                                                   | Super Admin, Inventory Manager                                                 |
| `PATCH /admin/vehicles/:id/status` (reserve, release, sell), `PATCH /admin/vehicles/:id/feature`                                        | Super Admin, Inventory Manager; reversing a sale: Super Admin                  |
| `POST /admin/media/signature`, `/admin/vehicles/:id/images` (attach, reorder, primary, delete)                                          | Super Admin, Inventory Manager                                                 |
| `POST`/`PATCH /admin/categories`, `/admin/makes`, `/admin/models`; `DELETE /admin/categories/:id`                                       | Super Admin                                                                    |
| `GET /admin/users`, `DELETE /admin/users/:id/sessions`                                                                                  | Super Admin                                                                    |
| `POST`/`GET /admin/enquiries`, `GET /admin/enquiries/:id`, `PATCH …/status`, `POST …/notes`, `PATCH …/follow-up`                        | Any administrator; Sales Representatives see only enquiries assigned to them   |
| `PATCH /admin/enquiries/:id/assign`                                                                                                     | Super Admin                                                                    |
| `GET /admin/customers`, `/admin/customers/:id`, `/admin/customers/:id/enquiries`                                                        | Any administrator; Sales Representatives see their own customers               |
| `GET /admin/customers/:id/export`, `POST /admin/customers/:id/anonymise`                                                                | Super Admin; audit-logged                                                      |
| `GET /faqs`, `GET /testimonials`                                                                                                        | Public; published items only                                                   |
| `GET`/`PATCH /admin/settings`, `GET /admin/settings/usd-rate/history`; FAQs and testimonials under `/admin/faqs`, `/admin/testimonials` | Super Admin; every change audit-logged                                         |
| `GET /admin/settings/usd-rate`                                                                                                          | Any administrator (for the stale-rate warning)                                 |
| `GET /admin/analytics/overview`, `/enquiries`, `/sources` (`?from=YYYY-MM-DD&to=YYYY-MM-DD`, 30 days by default)                        | Super Admin                                                                    |
| `GET /admin/analytics/inventory`, `/popular-vehicles`                                                                                   | Super Admin, Inventory Manager                                                 |

Sessions are HTTP-only cookies backed by `admin_sessions`, which stores only an HMAC of each token. State-changing requests from any origin other than `FRONTEND_URL` are refused. Errors always come back as `{ success: false, message, errors? }`.

Images upload from the browser straight to Cloudinary with a signature from the API, which then checks each file with Cloudinary before attaching it. Without the `CLOUDINARY_*` settings the upload endpoints answer 503. Without `RESEND_API_KEY`, emails (password resets, ended reservations) aren't sent; the API logs only their subject. A job every 15 minutes returns expired reservations to available and emails the Inventory Managers.

Enquiries: phone numbers are stored in E.164 (Nigerian local numbers become +234…), and each customer is found by phone. Website enquiries record when the visitor accepted the privacy policy and which version (`privacy_policy_version`, matching `PRIVACY_POLICY_VERSION` in `apps/web/src/lib/site.ts`). A daily job at 03:30 UTC anonymises customers with no activity for `customer_retention_months` (24) and clears idempotency keys older than a day.

## Website

`apps/web` renders the public site on the server: home, cars for sale with filters in the URL, category pages, vehicle pages with the Documents & price panel and an enquiry form, about, contact (with a general enquiry form), privacy policy, `sitemap.xml` and `robots.txt`. The browser sends enquiries and analytics events straight to the API, so rate limits see each visitor's own address. Pages cache API data for 60 seconds.

- Prices are in USD. The naira equivalent appears only when a Super Admin set the exchange rate (Dashboard → Settings) in the last 7 days. After that the dashboard shows a warning, and a daily job at 07:00 Lagos time emails the Super Admins once.
- WhatsApp buttons (home, listing cards, vehicle and contact pages) appear once `whatsapp_number` is set; until then pages offer the phone number. Clicks are counted as analytics events, never as enquiries.
- Sold cars stay on the website, marked Sold: in the listings (after the cars on sale), on their own page and in the sitemap. Only unpublishing or archiving takes a car off the site. Featured cars, "recently added" and "similar cars" show cars on sale only.
- Page-weight budget (AM-08): `pnpm --filter @omooye/web check:page-weight <vehicle page URL>`. CI runs it against a seeded car.

## Dashboard

The admin dashboard lives at `/admin` in `apps/web` (sign in at `/admin/login`). Its pages run in the browser and call the API with the admin's session cookie, so every permission is still enforced by the API.

| Screen                                                           | Who                                                                                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Overview, vehicles (list and detail), enquiries, customers       | Everyone; Sales Representatives see their own enquiries and customers, and can't change vehicles |
| Add and edit vehicles, photos, publish, reserve, sell, archive   | Super Admin, Inventory Manager                                                                   |
| Categories, makes and models                                     | Super Admin changes them; Inventory Managers can view                                            |
| Assign enquiries, export or anonymise a customer, reverse a sale | Super Admin                                                                                      |

Photo uploads need the Cloudinary settings in `apps/api/.env`. The password-reset email links to `/admin/reset-password`.

## Everyday commands

| Command                                        | What it does                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                     | Run web and API in watch mode                                                                    |
| `pnpm build`                                   | Production build of every app                                                                    |
| `pnpm lint` / `pnpm typecheck` / `pnpm test`   | Checks, as CI runs them                                                                          |
| `pnpm test:e2e`                                | Browser tests (Playwright) against the built apps; run `pnpm build` first and stop local servers |
| `pnpm --filter @omooye/e2e load-test [apiUrl]` | Short load test of the public API                                                                |
| `pnpm format`                                  | Format with Prettier                                                                             |
| `pnpm db:migrate`                              | Create and apply a migration after editing `apps/api/prisma/schema.prisma`                       |
| `pnpm db:studio`                               | Browse the database                                                                              |

API tests use the `omooye_test` database. Website tests (`apps/web`, Vitest and Testing Library) need no database. Browser tests (`apps/e2e`) recreate `omooye_e2e` on every run and need Playwright's Chromium once: `pnpm --filter @omooye/e2e exec playwright install chromium`.

API tests use the `omooye_test` database. Point `DATABASE_URL` at it, or rely on the default `postgresql://localhost:5432/omooye_test`, and run `pnpm db:deploy` against it once.

## Database notes

- `prisma/migrations/*_constraints_and_partial_indexes` holds SQL that Prisma's schema language can't express: partial indexes, the full-text index and CHECK constraints (positive price, E.164 phones, consent on website enquiries). Prisma ignores them when diffing, so later migrations leave them alone.
- The model-belongs-to-make rule is a composite foreign key generated from the Prisma relation.
- The Prisma client is generated into `apps/api/src/generated/prisma` (git-ignored) by `build` and `typecheck`.

## Brand

[DESIGN.md](DESIGN.md) describes the design system: colours, type, depth, shapes and how the main components use them. The tokens live in `apps/web/src/styles/tokens.css` and `globals.css`; brand colours come from the OMO-OYE Enterprise design system. Logos in `apps/web/public/brand` come from `Brand Design System/Emblem/logo-primary`.

The brand typeface, Ogaranya, is not in this repository: its licence forbids redistributing or making the font files downloadable. Plus Jakarta Sans (headlines and text) stands in, served by `next/font`. Font files are git-ignored.

## Deployment and security

- [docs/deployment.md](docs/deployment.md): putting staging and production online with Vercel, Render (`render.yaml`) and Neon, backups and rollbacks.
- [docs/security-review.md](docs/security-review.md): what was checked, what was fixed and what is accepted for now.
- Errors go to Sentry when `SENTRY_DSN` (API) and `NEXT_PUBLIC_SENTRY_DSN` (website) are set. No personal data is sent.
