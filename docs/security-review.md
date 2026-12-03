# Security review (QA-007)

Reviewed on 2 December 2026, against the API Specification §16, the OWASP Top 10 and the PRD's data-protection amendments (AM-07, AM-14, AM-17).

## Fixed in this review

| Finding                                                                                                                               | Fix                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A dependency with a known high-severity issue: `effect` 3.20.0 (ReDoS, GHSA-7589-6fvf-x4pw), pulled in by Prisma 7.10's config loader | Pinned `effect` to the patched 3.22 line through a pnpm override. `pnpm audit --prod` is clean.                                                                               |
| The API sent no security headers and announced `X-Powered-By: Express`                                                                | `helmet` with a deny-everything CSP (the API serves JSON only), `nosniff`, frame protection and HSTS; `X-Powered-By` removed. Tested in `test/health.e2e-spec.ts`.            |
| The website sent no security headers                                                                                                  | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, and in production a Content-Security-Policy and HSTS (`apps/web/next.config.ts`). |
| The sign-in cookie couldn't work if the website and API were on different sites                                                       | `COOKIE_SAME_SITE` setting (`lax` by default; `none` forces `Secure`). The deployment guide says to use one domain.                                                           |
| Production required an unused `WHATSAPP_PHONE_NUMBER` variable                                                                        | Removed; the number is a dashboard setting since sprint 6.                                                                                                                    |
| Enquiry errors about the car itself weren't shown to the visitor                                                                      | The form now shows errors that have no field of their own. Found by the end-to-end tests.                                                                                     |

## Checked and in place

- **Authentication**: argon2id passwords of at least 12 characters; database sessions storing only an HMAC of the token; HTTP-only cookies; logout revokes the session; deactivated users lose access on their next request; password-reset tokens are hashed, single-use and expire after 30 minutes; a reset signs the user out everywhere.
- **Brute force**: 5 sign-in attempts a minute per address and email; 3 reset requests a minute; enquiries 5 a minute and analytics events 60 a minute per address.
- **Authorisation**: every route needs a session unless marked public; roles are checked on the server for every change; Sales Representatives only reach their own enquiries and customers (404 otherwise, so records can't be probed).
- **CSRF**: state-changing requests from any origin other than the website are refused; SameSite=Lax cookies.
- **Input**: global DTO validation that rejects unknown fields (no mass assignment); prices, years, phone numbers (libphonenumber-js) and dates validated; JSON bodies limited to 100 KB.
- **Injection**: Prisma queries throughout; the few raw SQL queries use tagged templates with bound parameters.
- **XSS**: React escapes output; the only raw HTML is JSON-LD, with `<` escaped.
- **Uploads**: files go to Cloudinary directly; the API checks each upload's folder, format and size with Cloudinary itself and deletes rejects.
- **Open redirects**: the sign-in page only returns to `/admin…` paths.
- **Errors**: responses never include stack traces; unexpected errors go to the server log and Sentry.
- **Personal data**: no visitor IP addresses stored; analytics use a daily-rotating hash; Sentry receives no bodies, cookies, query strings or user details; customer export and anonymisation are audit-logged; inactive customers are anonymised after 24 months.
- **Secrets**: `.env` files are git-ignored and absent from history; production refuses to start without its required secrets; session and analytics secrets must be at least 32 characters.

## Accepted for now

- **The website's CSP allows inline scripts and styles.** Next.js inlines its start-up script without nonces. Moving to nonces means rendering every page dynamically, which would cost page speed. Revisit if third-party scripts are ever added.
- **Rate limits live in memory**, so they reset when the API restarts and only work with one instance. The deployment guide keeps one instance; add Redis before scaling out (PRD §19).
- **Requests without an Origin header pass the CSRF check.** Browsers always send Origin on these requests; tools like curl don't carry a session cookie.
- **Staging trusts two proxy hops** (`TRUST_PROXY_HOPS=2`) while the website forwards the API on default addresses. Someone calling the Render address directly can then choose the address that per-visitor rate limits see, by sending their own `X-Forwarded-For`. Sign-in limits also count per email, so this only loosens the enquiry and analytics limits on staging. Production uses its own domain and 1 hop.
- **The privacy policy** describes what the system does, but needs review by a lawyer before launch.
