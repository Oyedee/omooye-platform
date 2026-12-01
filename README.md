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

## Everyday commands

| Command                                      | What it does                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                                   | Run web and API in watch mode                                              |
| `pnpm build`                                 | Production build of every app                                              |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Checks, as CI runs them                                                    |
| `pnpm format`                                | Format with Prettier                                                       |
| `pnpm db:migrate`                            | Create and apply a migration after editing `apps/api/prisma/schema.prisma` |
| `pnpm db:studio`                             | Browse the database                                                        |

API tests use the `omooye_test` database. Point `DATABASE_URL` at it, or rely on the default `postgresql://localhost:5432/omooye_test`, and run `pnpm db:deploy` against it once.

## Database notes

- `prisma/migrations/*_constraints_and_partial_indexes` holds SQL that Prisma's schema language can't express: partial indexes, the full-text index and CHECK constraints (positive price, E.164 phones, consent on website enquiries). Prisma ignores them when diffing, so later migrations leave them alone.
- The model-belongs-to-make rule is a composite foreign key generated from the Prisma relation.
- The Prisma client is generated into `apps/api/src/generated/prisma` (git-ignored) by `build` and `typecheck`.

## Brand

Colours, type scale, radii and shadows in `apps/web/src/styles/tokens.css` and `globals.css` come from the OMO-OYE Enterprise design system. Logos in `apps/web/public/brand` come from `Brand Design System/Emblem/logo-primary`.

The brand typeface, Ogaranya, is not in this repository: its licence forbids redistributing or making the font files downloadable. Rubik stands in. Font files are git-ignored.
