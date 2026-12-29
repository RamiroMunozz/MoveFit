# MoveFit

Web application for MoveFit, a store for supplements, sportswear and sports
accessories. It serves a public catalog in Spanish with fictional sample data.
There is no cart, ordering or admin panel yet. A local database with the catalog
tables and their access rules exists; the pages do not read from it.

## Prerequisites

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`, with npm
- Git
- Docker, only for the local database, `npm run db:seed` and `npm run test:db`

The application and `npm test` need no environment variables or secrets. No
hosting account is needed.

## Setup

```sh
npm ci
npx playwright install chromium
```

`npm ci` installs the exact versions in `package-lock.json`. The second command
downloads the browser for the end-to-end tests; run it once, and again after
upgrading Playwright.

## Commands

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server at `http://localhost:3000` |
| `npm run build` | Production build |
| `npm run start` | Serves the production build; run `npm run build` first |
| `npm run lint` | ESLint, including the domain import rule; warnings fail |
| `npm run typecheck` | Generates Next.js types, then runs TypeScript |
| `npm test` | Vitest tests that need no database, single run |
| `npm run test:db` | Vitest tests against the local database, which must be running |
| `npm run db:start` | Starts the local Supabase stack in Docker |
| `npm run db:stop` | Stops it and keeps its data |
| `npm run db:reset` | **Deletes all local database data** and applies the migrations again |
| `npm run db:seed` | Loads or restores the fictional catalog in the local database |
| `npm run test:e2e` | Playwright tests in Chromium |

Only `npm run test:db` needs the local database; every other check runs with
Docker stopped. It fails, without skipping, when the database is not running or
refuses a configured value, and it says which variable to check.

`npm run test:e2e` builds the application and serves it on
`http://127.0.0.1:3100`, so that port must be free.

## Local database

With Docker running, `npm run db:start` starts Supabase on this machine; the
first run downloads its images. `npx supabase status` then shows the values for
two files that are not committed:

| File | Variable | Label in `status` |
|------|----------|-------------------|
| `.env.local` | `SUPABASE_URL` | Project URL |
| `.env.local` | `SUPABASE_PUBLISHABLE_KEY` | Publishable |
| `.env.tools.local` | `SUPABASE_SECRET_KEY` | Secret |
| `.env.tools.local` | `SUPABASE_DB_URL` | Database URL |

`.env.example` lists the four names without values. Only local addresses are
accepted. Next.js loads `.env.local` but not `.env.tools.local`, so the secret
stays out of the application.

`npm run db:seed` writes the fictional sample catalog, so run it after a reset. It
replaces only rows whose origin is `sample`, adds missing top categories and
leaves every other row as it is. If a row that is not sample data already uses
one of its product slugs, it changes nothing and says which.

`npm run test:db` uses the same database. Before it touches anything it stops if
it finds data entered by hand (a `store` product, an added category or a changed
top category) or demo data, and changes nothing. Otherwise it **deletes the whole
catalog**, runs, and loads the fictional catalog again. Edits made by hand to
`sample` rows are lost.

Migrations are in `supabase/migrations/`. After adding one, run
`npm run db:reset`. Running `npx supabase db reset` directly does the same, so it
**also deletes all local data**.

The database decides what visitors may read, using the publishable key: the
public columns of categories, published products and their active variants. Stock
quantities, drafts, archived products and inactive variants are not readable, and
nothing is writable. A product is visible only if it is published and has an
active variant. Every row records its `origin` (`store`, `sample` or `demo`);
a row added by hand is `store`.

A new table in `public` receives Supabase's default grants. Revoke them, enable
row-level security and grant only what visitors need; `npm run test:db` fails
otherwise.

The Supabase CLI reports usage data unless you turn it off with
`npx supabase telemetry disable`.

## Catalog

| URL | Page |
|-----|------|
| `/` | Home, with links into the catalog |
| `/productos` | Every published product |
| `/categorias/<slug>` | One category: `suplementos`, `indumentaria` or `accesorios` |
| `/productos/<slug>` | Product detail; `?variante=<id>` selects a variant |

Unknown and unpublished products respond 404. Catalog pages are rendered for each
request. Option values are links, so selecting works without JavaScript. Only
availability reaches the browser, never stock quantities.

### Sample data

Products and prices are invented and live in
`src/adapters/in-memory/sample-catalog.ts`; every catalog page says so. To use
another source, implement `CatalogRepository`
(`src/domain/catalog/repository.ts`), run the contract suite in `tests/contract/`
against it and select it in `src/composition/catalog.ts`.

## Structure

```text
src/app/              Next.js pages, components and styles
src/composition/      Chooses the catalog data source
src/adapters/         Implementations of the domain ports
src/domain/           Business rules, framework-free
scripts/catalog/      Local database tools
supabase/             Local database configuration and migrations
tests/domain/         Vitest tests for the business rules
tests/contract/       Expectations every catalog data source must meet
tests/adapters/       Runs the contract and checks the sample data
tests/app/            Vitest tests for component markup
tests/architecture/   Vitest checks for the domain import rule
tests/scripts/        Vitest tests for the local tools
tests/db/             Schema, access, writer and contract tests; need the database
tests/e2e/            Playwright tests
openspec/             Specifications and change planning
```

## Domain import rule

A module in `src/domain`, including its subfolders, may only import `./...` or
`@/domain/...`, and the specifier must not contain `..`. Framework, UI and
infrastructure packages, Node built-ins, other aliases, `import()`, `require`,
`import x = require()`, import types and JSX are all rejected. Code outside
`src/domain` is not restricted.

`npm run lint` reports violations. See [src/domain/README.md](src/domain/README.md)
for the details and for what the rule cannot catch.
