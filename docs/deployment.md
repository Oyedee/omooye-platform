# Deploying OMO-OYE

How to put the platform online (DEP-001 to DEP-005). The stack follows PRD §19: **Vercel** for the website, **Render** for the API, **Neon** for PostgreSQL, **Cloudinary** for photos, **Resend** for email and **Sentry** for errors.

You create the accounts and paste keys into each service's own dashboard. Keys never go into the repository or a chat.

## Environments

|            | Staging                        | Production             |
| ---------- | ------------------------------ | ---------------------- |
| Git branch | `main` (every merged PR)       | `production`           |
| Website    | `https://staging.<domain>`     | `https://www.<domain>` |
| API        | `https://api-staging.<domain>` | `https://api.<domain>` |
| Database   | Neon branch `staging`          | Neon branch `main`     |
| Render     | `omooye-api-staging` (free)    | `omooye-api` (Starter) |

**For now only staging is set up.** It runs on Render's free plan, so Render doesn't ask for payment details. The production service is commented out in `render.yaml`; see [Going live](#6-going-live) when you're ready.

Promote what's on staging to production with:

```bash
git push origin main:production
```

### Why the API needs a subdomain of the website's domain

Admins sign in with a cookie set by the API. Browsers send it to the API only when the website and the API are on the **same site** (`www.<domain>` and `api.<domain>` are; `omooye.vercel.app` and `omooye-api.onrender.com` are not). Use custom domains for both, and keep `COOKIE_SAME_SITE=lax`.

### Without your own domain (staging today)

On the default `vercel.app` and `onrender.com` addresses the API's cookie is a third-party cookie, and Safari (every iPhone browser), Brave, Firefox's strict mode and Chrome's incognito block it: sign-in succeeds but `/auth/me` answers "Authentication required". So the website forwards the API instead:

- Vercel: `API_URL` = `https://omooye-api-staging.onrender.com/api/v1` (the website forwards `/api/v1/*` there and its server reads data from it directly), and `NEXT_PUBLIC_API_URL` = `https://<project>.vercel.app/api/v1` (the browser calls the website, so the cookie is first-party).
- Render: `COOKIE_SAME_SITE=lax`, `FRONTEND_URL` = `https://<project>.vercel.app`, and `TRUST_PROXY_HOPS=2` (set in `render.yaml`) so rate limits see the visitor's address behind both Vercel and Render.

Once you have custom domains, point `NEXT_PUBLIC_API_URL` at `https://api-staging.<domain>/api/v1`, remove `API_URL` from Vercel, and set `TRUST_PROXY_HOPS` back to 1. Don't use `COOKIE_SAME_SITE=none`: the browsers above block the cookie anyway.

## 1. Neon (database)

1. Create a project in **AWS Europe (Frankfurt)**, the region closest to the API and to Lagos.
2. The project starts with a `main` branch: that is production. Create a second branch called `staging` from it.
3. For each branch, copy the **direct** connection string (the host without `-pooler`). The API runs one instance, and Prisma migrations need a direct connection.
4. **Backups (DEP-004).** Neon keeps a point-in-time history of every change. Choose a plan whose history covers at least **7 days** (Settings → Storage → History retention).
   - To restore: create a branch from a point in time just before the problem, check its data, then point `DATABASE_URL` of `omooye-api` at it (or reset `main` from it).
   - Rehearse a restore into a throwaway branch once a month; delete the branch afterwards.
   - Personal data in backups ages out with the history window, so anonymised customers stay anonymised after it passes.

## 2. Cloudinary, Resend and Sentry

- **Cloudinary**: create an account. From the dashboard take the cloud name, API key and API secret. Uploads are signed by the API, so no upload preset is needed.
- **Resend**: add and verify your domain (DNS records), then create an API key. The sender is something like `OMO-OYE Enterprise <no-reply@<domain>>`.
- **Sentry** (DEP-005): create two projects, `omooye-api` (Node.js) and `omooye-web` (Next.js), and copy each DSN. Both are set up to send no personal data: no request bodies, cookies, query strings or user details.

## 3. Render (API)

1. In Render: **New → Blueprint**, pick this repository. Render reads `render.yaml` and proposes `omooye-api-staging`.
2. Fill the values it asks for (the Production column is for later):

   | Variable                                                               | Staging                    | Production             |
   | ---------------------------------------------------------------------- | -------------------------- | ---------------------- |
   | `DATABASE_URL`                                                         | Neon `staging` direct URL  | Neon `main` direct URL |
   | `FRONTEND_URL`                                                         | `https://staging.<domain>` | `https://www.<domain>` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from Cloudinary            | same                   |
   | `RESEND_API_KEY`, `MAIL_FROM`                                          | from Resend                | same                   |
   | `SENTRY_DSN`                                                           | `omooye-api` DSN           | same                   |

   `SESSION_SECRET` and `ANALYTICS_HASH_SALT_SECRET` are generated by Render, different for each service.

3. Database migrations:
   - **Staging (free plan)** runs `prisma migrate deploy` each time the service starts, because free services have no pre-deploy command. If a migration fails, the new version doesn't start and Render keeps the previous one running.
   - **Production (Starter)** runs it as a pre-deploy command, before the new version takes traffic.

   Both are checked through `/api/v1/health`.

4. Add custom domains: `api-staging.<domain>` and `api.<domain>` (Settings → Custom Domains), and create the DNS records Render shows.
5. Keep **one instance** per service. Rate limits and the scheduled jobs (reservation expiry, data retention, exchange-rate reminder) run inside it; PRD §19 says to add Redis before running more.
6. **What the free plan means for staging:**
   - It sleeps after 15 minutes without traffic. The next request wakes it, which takes about a minute, so the first page load after a quiet spell is slow.
   - The scheduled jobs don't run while it sleeps. A reservation can stay past its end until the service next wakes, which is fine for testing.
   - It has no **Shell** tab, so the first setup runs from your computer (section 5).
   - Render's free plan limits monthly running hours and bandwidth. A test site stays well within them.

## 4. Vercel (website)

1. **Add New → Project**, import this repository.
2. Root directory: `apps/web`. Framework: Next.js. Leave the build settings at their defaults.
3. Settings → Git → **Production branch**: `production`.
4. Environment variables (Settings → Environment Variables):

   | Variable                         | Preview (staging)                     | Production                    |
   | -------------------------------- | ------------------------------------- | ----------------------------- |
   | `NEXT_PUBLIC_API_URL`            | `https://api-staging.<domain>/api/v1` | `https://api.<domain>/api/v1` |
   | `NEXT_PUBLIC_SITE_URL`           | `https://staging.<domain>`            | `https://www.<domain>`        |
   | `NEXT_PUBLIC_SENTRY_DSN`         | `omooye-web` DSN                      | same                          |
   | `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `staging`                             | `production`                  |

   `NEXT_PUBLIC_*` values and `API_URL` are built into the site, so redeploy after changing them. Until staging has its own domain, use the values in [Without your own domain](#without-your-own-domain-staging-today) instead.

5. Domains: add `www.<domain>` (production) and `staging.<domain>`, assigning the staging domain to the `main` branch.

## 5. First deploy

After both services are live on staging:

Staging's free plan has no shell, so run these two commands on your Mac, from the repository folder, against the Neon `staging` branch. Copy its direct connection string from Neon, and run `pnpm install` first if you haven't.

1. Put the connection string in your terminal session only, so it isn't saved in a file or your shell history (paste it when asked):

   ```bash
   read -rs "DATABASE_URL?Neon staging URL: " && export DATABASE_URL
   ```

2. Load the catalogue and default settings. With `NODE_ENV=production` this adds categories, makes, models and settings only, never sample cars:

   ```bash
   NODE_ENV=production pnpm --filter @omooye/api db:seed
   ```

3. Create the first Super Admin. You're asked for a password of at least 12 characters:

   ```bash
   pnpm --filter @omooye/api admin:create --email you@<domain> --name "Your Name"
   ```

4. Close the terminal tab (or run `unset DATABASE_URL`) so later commands go back to your local database.

Then:

5. Sign in at `https://staging.<domain>/admin`, then in **Settings** set the exchange rate, WhatsApp number, opening hours and social links.
6. Check the deploy:

   ```bash
   curl https://api-staging.<domain>/api/v1/health
   pnpm --filter @omooye/web check:page-weight https://staging.<domain>/vehicles/<a-published-car>
   pnpm --filter @omooye/e2e load-test https://api-staging.<domain>/api/v1
   ```

   Run the load test only against staging, and outside busy hours.

## 6. Going live

1. In Render, add payment details (Account → Billing).
2. In `render.yaml`, uncomment the `omooye-api` block at the bottom (remove the `# ` after the two leading spaces on each line). Commit and merge it to `main`.
3. Render picks up the Blueprint change and asks for the production values (Neon `main` URL, `https://www.<domain>` and the same keys as staging).
4. Create the `production` branch and deploy it: `git push origin main:production`.
5. Set up Vercel's production domain (section 4), then repeat the first setup (section 5) with the Neon `main` URL. On the Starter plan you can also use the service's **Shell** tab instead.

Staging can stay on the free plan after you go live.

## Rolling back

- **API**: Render → the service → Events → pick the previous deploy → **Rollback**.
- **Website**: Vercel → Deployments → the previous production deployment → **Promote to Production**.
- **Database**: migrations only move forward. Write them so the previous version of the API still works with the new schema (add columns before using them; remove them a release later). For data mistakes, restore from Neon's history (section 1).

## Rotating secrets

- `SESSION_SECRET`: changing it signs every admin out. Safe at any time.
- `ANALYTICS_HASH_SALT_SECRET`: changing it only splits that day's visitor counts.
- Cloudinary, Resend and Sentry keys: create the new key, update Render or Vercel, redeploy, then revoke the old key.
