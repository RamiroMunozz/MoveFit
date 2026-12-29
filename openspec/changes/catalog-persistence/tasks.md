# Tasks: Catalog Persistence

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | About 2,740 authored lines (design); plausible range 2,750-3,500. Lockfile, binary images and CLI-generated files excluded |
| 400-line budget risk | High for the whole change |
| Chained PRs recommended | Yes, as sequential work-unit commits (no PRs are opened) |
| Suggested split | 1, 2a, 2b, 3, 4, 5a, 5b, 6a, 6b, committed in order on `desarrollo` |
| Delivery strategy | ask-on-risk |
| Chain strategy | stacked-to-main (closest guard value; see branch model) |

Decision needed before apply: No (approved 2026-12-29)
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

**Size decision (user, 2026-12-29):** slice 1 took about 1,765 authored lines against an estimate of 380, so the forecast above is too low; the whole change may reach 6,000-8,000. The user accepted commits over 400 lines when each holds one complete function. Keep access and data-loss tests thorough and other tests brief, and report the size before each commit.

**Branch model:** only `main` and `desarrollo` exist. Slices are commits on `desarrollo`: no feature branches, PRs or push. The guard value above creates no branch and merges nothing into `main`.

**Approved:** the user approved the nine slices on 2026-12-29.

**Slice 1 is committed in two parts**, because it would exceed 400 authored lines. Part one is tasks 1.2-1.8, `chore(db): add local supabase tooling`. Part two is tasks 1.9-1.17, with the message in 1.17.

| Slice | Design estimate | Budget risk | Split point if it exceeds 400 |
|-------|-----------------|-------------|-------------------------------|
| 1 Tooling, schema, access | 380 | High | Tooling and constraints (1.1-1.9), then grants and RLS |
| 2a Adapter, writer, contract | 350 | High | Adapter (2.1-2.6), then writer, guard, seed and contract |
| 2b Composition, errors, e2e, reset | 330 | Medium | Guarded reset, then composition and error page |
| 3 Brand | 180 | Low | None expected |
| 4 Subcategories | 350 | Medium | Data and contract, then pages and navigation |
| 5a Image storage and route | 300 | Medium | Schema and policy, then adapter and route |
| 5b Card, gallery, sample images | 230 | Low | None expected |
| 6a Demo file and validation | 290 | Low | None expected |
| 6b Load, removal, notice | 330 | Medium | Load and removal, then notice |

A slice over budget is reported to the user before committing. Never shrink it by dropping tests, docs or comments.

### Suggested Work Units

Each unit is one commit on `desarrollo`. Rollback is by revert, newest first, then `npm run db:reset`.

| Unit | Goal | Focused test command | Runtime harness | Rollback boundary |
|------|------|----------------------|-----------------|-------------------|
| 1 | Local database with access rules | `npm run test:db` | `db:start`, `db:reset`, API reads with the publishable key | `supabase/`, `tests/db/`, `scripts/catalog/env.ts`, `db:*` scripts |
| 2a | Supabase source matches in-memory | `npm run test:db -- tests/db/catalog.test.ts` | `npm run db:seed`; site still in-memory | `src/adapters/supabase/`, writer, UUID ids |
| 2b | Site served from the database | `npm run test:e2e` | Built app, live price change, faulty servers on 3101 and 3102 | Composition, error page, e2e setup, reset guard |
| 3 | Brand | `npm run test:db` | Card and detail on the built app | Brand migration, field, UI |
| 4 | Subcategories | `npm run test:e2e` | Subcategory URLs, wrong parent 404 | Subcategory migration, route, navigation |
| 5a | Private images behind the app | `npm run test:db -- tests/db/images.test.ts` | `/imagenes/...` returns 200 and 404 | Images migration, image store, route |
| 5b | Images visible | `npm run test:e2e -- tests/e2e/gallery.spec.ts` | Gallery by keyboard | Card, gallery, sample images |
| 6a | Demo file contract | `npm test -- tests/scripts/demo-file.test.ts` | N/A: validation only, no command yet | `demo-file.ts`, example, ignore rule |
| 6b | Demo load, removal, notice | `npm run test:db -- tests/db/demo.test.ts` | `demo:load` example, `demo:remove`, `db:seed` | Commands, `isDemo`, notice (remove demo data before reverting) |

## Order and Parallelism

- Slices are strictly sequential; each depends on the one before. There is one writer.
- Inside a slice, tasks run in order. Tasks marked **[P]** do not depend on each other and may be done in any order.

## Working Rules

- Strict TDD. Observe RED before GREEN and record command and failure. RED is a failed assertion, or a missing module for the first test of a unit. A stopped stack, build or port failure is not RED.
- **Guard** tests pass on first run by design; record them as guards. For access policies, run the negative test against a temporarily permissive state first.
- **[USER]** tasks are done by the user. Agents stop and wait. Agents never read, write, print or diff `.env*` files (including `.env.example`), and never record key values.
- Do not import `src/composition/catalog.ts` from Vitest tests.
- A new migration needs `npm run db:reset`, which deletes all local data.
- Local only: no remote database, deployment or push.
- **The user makes every commit.** Agents never stage or commit: at each gate they stop and give the user the exact file list and message. One conventional commit per slice, no AI attribution, only the slice's files.

### Gate applied at the end of every slice

1. `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`, `npm run build` exit 0 with the stack running (only the commands that exist by that slice).
2. The site works: the built app serves home, listing, one category and one product.
3. `README.md` and the context in `openspec/config.yaml` describe the delivered state.
4. `git status --short` shows no `.env.local`, `.env.tools.local`, `supabase/.temp/`, `supabase/.branches/` or `demo/`. Staged files hold no secret key, demo data, real price, real brand, phone number or client detail. Exclude `.env.example` from any diff or content search.
5. Count authored additions plus deletions, including new files, without staging; apply the forecast rule if over 400.
6. Stop and hand the commit to the user.

## Phase 1: Slice 1 - Tooling, Base Schema, Access

- [x] 1.1 **[USER]** Start Docker Desktop and confirm it is running.
- [x] 1.2 **V0, hard gate.** Add pinned `supabase` (dev) to `package.json`, initialize `supabase/config.toml`, and verify: `npm ci` installs the CLI; `start`, `status`, `db reset`, `stop` work; `db reset` acts only on the local stack; `stop` keeps data. Record config file name, key names (not values), PostgreSQL version (15 or later), readiness after reset, memory use and services that can be disabled. **Stop and report before writing any schema if anything fails.**
  - Result: passed. The CLI (3.8.0) creates `supabase/config.jsonc`, not `config.toml`. `auth` must stay enabled, or no publishable or secret key is created. Details in `apply-progress.md`.
- [x] 1.3 Ignore `supabase/.temp/`, `supabase/.branches/` and any other local state seen in 1.2 in `.gitignore`; confirm with `git status`. Disable unused services in `supabase/config.toml` and the SQL seed.
- [x] 1.4 Add pinned `@supabase/supabase-js` (runtime), `postgres` and `tsx` (dev); add scripts `db:start`, `db:stop`, `db:reset` (plain CLI), `test:db` to `package.json`.
- [x] 1.5 RED: `tests/scripts/env.test.ts` for the local-only rule (`127.0.0.1`, `localhost`, `[::1]`; non-local host and database URL with query string refused; missing variable named without values). Run `npm test -- tests/scripts/env.test.ts`.
- [x] 1.6 GREEN: `scripts/catalog/env.ts` with variables, local-only check and reachability check ("The local database is not running. Start Docker and run npm run db:start.").
- [x] 1.7 **[USER]** Create `.env.local` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`), `.env.tools.local` (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`) and `.env.example` (the four names, no secret values) by hand, taking values from `supabase status`.
  - Done: the user corrected `SUPABASE_DB_URL`; `npm run test:db` passed 4/4. Part one committed as `5adb652`.
- [x] 1.8 Create `vitest.db.config.mts` (`fileParallelism: false`, `@` alias) and `tests/db/global-setup.ts` (check database and API, fail non-zero, never skip); exclude `tests/db/**` in `vitest.config.mts`. Verify with the stack stopped that `npm run test:db` fails with the message and `npm test` passes. Check **V4** (part): `tsx` resolves `@/`, `postgres` runs one transaction, `process.loadEnvFile` keeps variables already set; otherwise use relative imports or pass values explicitly.
- [x] 1.9 RED then GREEN: in `tests/db/schema.test.ts` and `supabase/migrations/*_base.sql`, create `categories`, `products`, `variants` (`id uuid`, `price_centavos numeric`, generated `in_stock`, constraint name `products_category`), then drive each constraint of design Decision 1: status, origin, fractional/negative/unsafe price and stock, option arrays, repeated active combination, slug format and uniqueness. Includes: unknown status rejected, variant id stable across deactivation, stored positions define order. Test rows are named "Test fixture ...".
- [x] 1.10 RED then GREEN: draft with only a name is accepted; published product without slug, category or description is rejected; active variant with wrong value count fails at commit (deferred trigger in `private`); inactive variant with old shape is accepted.
- [x] 1.11 RED then GREEN: the migration inserts the three top categories with origin `store`; `tests/db/schema.test.ts` checks they agree with `src/adapters/in-memory/sample-catalog.ts` (read-only) in slug, name and position.
- [x] 1.12 RED then GREEN: `tests/db/access.test.ts` with the publishable key. First state: table exists but `anon` cannot read it. Then `private.is_visible`, column grants and policies so published rows are readable. Every negative case first proves the hidden row exists through the direct connection. Check **V1** (price is a JSON number; otherwise convert and validate in row mapping) and **V3** (publishable key maps to `anon`; record the API row limit; otherwise use and document the local key that does).
- [x] 1.13 RED then GREEN: draft, archived, inactive variant and all-inactive product are hidden, including their variants. Check **V2**: helper bypasses RLS, is not callable as RPC, policies work without a grant on `is_active`; otherwise grant `is_active` and review ownership.
- [x] 1.14 RED then GREEN: selecting, filtering and ordering on `stock` and `select=*` are denied; availability follows stock set to zero; every insert, update and delete is denied and data is unchanged.
- [x] 1.15 RED then GREEN: structural guard in `tests/db/schema.test.ts`: every `public` table has RLS and the privileges of `anon` equal an explicit list; `authenticated` and `service_role` have none on catalog tables.
- [x] 1.16 [P] Document in `README.md`: Docker prerequisite, env variable names, `db:*`, `test:db`, which checks need the stack, and that direct CLI reset deletes data. Update `openspec/config.yaml`.
- [ ] 1.17 Gate. Also verify `npm ci` with Docker stopped (**[USER]** stops and restarts Docker) leaves the lockfile unchanged. Commit `feat(db): add local catalog schema with access rules`.
  - Gate passed. Open: the user's commit, and `npm ci` with Docker itself stopped (run so far only with this project's stack stopped).

## Phase 2: Slice 2a - Adapter, Writer, Contract

- [x] 2.1 RED: `tests/adapters/supabase/config.test.ts`: missing variable named without values; publishable key starting `sb_secret_` rejected.
- [x] 2.2 GREEN: `src/adapters/supabase/config.ts` (`readSupabaseConfig`), no validation on import.
- [x] 2.3 RED: `tests/adapters/supabase/client.test.ts` with a recording `fetch`: database and Storage calls use `cache: "no-store"` and a 5 s timeout. Then GREEN: `src/adapters/supabase/client.ts` (`persistSession: false`). Check **V4** (fetch part); otherwise wrap the calls that skip it.
- [x] 2.4 RED: `tests/adapters/supabase/catalog.test.ts` for row mapping (`in_stock` to availability, `createProduct`, API error throws through `unwrap`).
- [x] 2.5 RED: in the same file, a malformed row is omitted from lists, reported through `onInvalidProduct(slug, error)`, and throws by slug.
- [x] 2.6 GREEN then REFACTOR: `src/adapters/supabase/catalog.ts`, naming columns explicitly and ordering by `position, id`.
- [x] 2.7 Add `origin` (`DataOrigin`) to `CatalogSeed` in `src/domain/catalog/record.ts`; replace readable variant ids with fixed UUIDs in `src/adapters/in-memory/sample-catalog.ts` and update `tests/e2e/product.spec.ts`. `npm test` and `npm run test:e2e` stay green.
- [x] 2.8 RED: `tests/db/catalog.test.ts` runs `tests/contract/catalog-repository.contract.ts` (read-only) against the Supabase adapter; no assertion changes. Expect missing writer.
- [x] 2.9 RED: in `tests/db/catalog.test.ts`, test-guard cases: any `store` product stops with up to five names, never suggests reset, changes nothing; otherwise any `demo` product stops and names `demo:remove`, tests, `demo:load`. Top categories are ignored.
- [x] 2.10 GREEN: `scripts/catalog/store.ts` (one transaction over `postgres`, clear, write, guard); wire the guard, clear and restore into `tests/db/global-setup.ts`. Contract passes on both sources.
- [x] 2.11 RED: seed cases: `db:seed` replaces only `sample` data, leaves `store` rows, restores missing top categories; with the stack down exits non-zero with the message.
- [x] 2.12 GREEN: `scripts/catalog/cli.ts` seed command and `db:seed` script in `package.json`; verify a fresh reset plus seed gives the fictional catalog with no demo rows.
- [x] 2.13 [P] Document `db:seed` and the test guard in `README.md`; update `openspec/config.yaml`.
- [ ] 2.14 Gate. Commit `feat(catalog): add supabase adapter and catalog writer`.
  - Gate passed. Open: the user's commit.

## Phase 3: Slice 2b - Composition, Error Page, E2E, Guarded Reset

- [ ] 3.1 RED: `tests/scripts/reset-guard.test.ts`: each row of the Decision 7 reset table as a pure decision (state plus flag), unknown arguments rejected, local-only applies. No test runs a real reset.
- [ ] 3.2 GREEN: guarded reset in `scripts/catalog/cli.ts` (one fixed `supabase db reset` command, then seed waiting up to 60 s); point `db:reset` to it; flag `-- --delete-store-data`.
- [ ] 3.3 Move the build into the `test:e2e` script, add e2e preparation (check stack, guard, clear, seed) and restore in `package.json` and `playwright.config.ts`. Existing e2e specs stay green against the in-memory source.
- [ ] 3.4 RED: `tests/e2e/live-data.spec.ts`: a privileged price change and an archive appear on the next request (listing omits it, URL is 404) without rebuild.
- [ ] 3.5 RED: `tests/e2e/failure.spec.ts` with extra servers on 3101 (closed port) and 3102 (empty configuration), waiting on `port`: listing, category and product return 500 with Spanish text, no sample product, no error message; unknown product on the healthy server stays 404. Check **V6**: empty variable not replaced from `.env.local`, three servers fit in memory; otherwise run faulty servers one at a time.
- [ ] 3.6 GREEN: `src/composition/catalog.ts` with `await connection()` and lazy Supabase catalog; `src/app/error.tsx` (client, neutral Spanish, "Reintentar", never `error.message`). Read the Next.js error docs in `node_modules/next/dist/docs/` first. No fallback to sample data.
- [ ] 3.7 **V5, stop condition.** Verify status 500 and visible Spanish text for page, layout and missing configuration, and 404 with an async layout. If it fails, **stop slice 2b** for a redesign or spec decision and report what appears without JavaScript.
- [ ] 3.8 Verify `npm run build` succeeds with Docker stopped and the four variables set empty in the shell; `npm run lint`, `typecheck`, `npm test` also pass. Verify `npm run dev` serves the Spanish home page, and the app works without `.env.tools.local` values in its process.
- [ ] 3.9 [P] Document guarded reset, e2e prerequisites, that tests may remove demo data, and the direct CLI bypass in `README.md`; update `openspec/config.yaml`.
- [ ] 3.10 Gate. Commit `feat(catalog): serve the catalog from the local database`.

## Phase 4: Slice 3 - Brand

- [ ] 4.1 RED then GREEN: `brand: string | null` in `tests/domain/catalog/product.test.ts`, `src/domain/catalog/{product,record}.ts`.
- [ ] 4.2 RED: brand cases in `tests/contract/catalog-repository.contract.ts` (with and without; exact public keys add `brand`, nothing weakened). RED on both sources.
- [ ] 4.3 RED: `tests/db/{schema,access}.test.ts`: brand name unique ignoring case; brand of a draft only is hidden; writes denied; privilege list updated.
- [ ] 4.4 GREEN: `supabase/migrations/*_brands.sql`, both adapters, `scripts/catalog/store.ts` (guard and reset check include `store` brands; seed reuse by `lower(name)`), fictional brand in sample data.
- [ ] 4.5 RED then GREEN: brand on card and detail, none and no empty label without it: `tests/e2e/listing.spec.ts`, `tests/e2e/product.spec.ts`, `src/app/_components/{product-card,product-detail}.tsx`.
- [ ] 4.6 [P] Update `README.md` and `openspec/config.yaml`.
- [ ] 4.7 Gate. Commit `feat(catalog): add product brands`.

## Phase 5: Slice 4 - Subcategories

- [ ] 5.1 **[USER]** Confirm the owner's answer: is one subcategory level enough for clothing? With no answer, use one level and record it as the default. A different answer stops the slice for a design update.
- [ ] 5.2 RED: `tests/db/schema.test.ts`: subcategory of another category rejected, second level rejected, subcategory without category rejected, sibling slug uniqueness.
- [ ] 5.3 GREEN, check **V7**: `supabase/migrations/*_subcategories.sql` (drop `products_category`; composite keys; grants). If a generated column cannot be a foreign key target use a trigger; if embedding through `products_top_category`/`products_subcategory` fails, join categories in the adapter.
- [ ] 5.4 RED: contract and domain cases: `TopCategory` with ordered subcategories, `subcategory` on products, parent lists direct and descendant products once in global order, child lists only its own, product without subcategory. Change the `slugs()` helper to pass no filter without a slug; assertions unchanged.
- [ ] 5.5 GREEN: `src/domain/catalog/{product,record,repository}.ts`, both adapters, `scripts/catalog/store.ts` (guard and reset include `store` subcategories; reuse by parent and slug), sample data with one subcategorized product beside a direct one; access tests and privilege list.
- [ ] 5.6 RED: `tests/e2e/categories.spec.ts` and `product.spec.ts`: direct subcategory URL, title `<Sub> - <Category> | MoveFit`, notice, parent link; empty subcategory 200 with message; unknown, wrong parent and subcategory-as-category are 404; navigation shows the current category's subcategories; home shows top only; product links its subcategory or shows no label.
- [ ] 5.7 GREEN then REFACTOR: `src/app/(catalog)/categorias/[slug]/[subcategory]/page.tsx`, category page, `src/app/_components/{category-nav,product-detail}.tsx`, `src/app/page.tsx` if needed.
- [ ] 5.8 RED then GREEN (or **guard**): in `tests/e2e/live-data.spec.ts`, a new brand, subcategory, option name and value stored with privileged access appear without a rebuild; remove them afterwards.
- [ ] 5.9 [P] Update `README.md` and `openspec/config.yaml`.
- [ ] 5.10 Gate. Commit `feat(catalog): add subcategory pages`.

## Phase 6: Slice 5a - Image Storage, Adapter, Route

- [ ] 6.1 **V8** probe before building: bucket created by migration; private download with the publishable key under RLS; optimizer reads a relative `/imagenes/...`; how Storage reports missing and denied; whether `db reset` clears files; signed URL possible for a visible image and impossible for a draft's. If bucket creation fails, declare it in configuration; if private access fails, stop and report, then use the public bucket with hashed names behind the route and document the limit.
- [ ] 6.2 RED then GREEN: `images` (`path`, `alt`) in domain, record, contract and product tests (records only; order kept; empty list; exact public keys updated).
- [ ] 6.3 RED: `tests/db/{images,access,schema}.test.ts`: path format check; draft and archived image records and files cannot be read or listed; published ones can; upload, replace and delete denied; bucket limits (5 MB, JPEG, PNG, WebP; no SVG). Run against a permissive state first.
- [ ] 6.4 GREEN: `supabase/migrations/*_images.sql` (table, private bucket, grants, policy), both adapters, `scripts/catalog/store.ts`.
- [ ] 6.5 RED: `tests/e2e/images.spec.ts` with a fictional image stored by the test: route 200 with stored type, `nosniff`, `Cache-Control: public, max-age=3600`; invalid path, missing and hidden give 404; optimizer request succeeds; Storage failure gives 500.
- [ ] 6.6 GREEN: `ProductImageStore` in `src/domain/catalog/repository.ts`, `src/adapters/supabase/image-store.ts`, `getImageStore()` in `src/composition/catalog.ts`, `src/app/imagenes/[...path]/route.ts` (full regex match).
- [ ] 6.7 [P] Document in `README.md` the archived-image limit (optimizer cache, signed URLs); update `openspec/config.yaml`.
- [ ] 6.8 Gate. Commit `feat(catalog): serve private product images`.

## Phase 7: Slice 5b - Card, Gallery, Sample Images

- [ ] 7.1 RED: `tests/db/images.test.ts`: sample files under `scripts/catalog/sample-images/` are named by their SHA-256; seeding uploads them and is repeatable.
- [ ] 7.2 GREEN: `scripts/catalog/images.ts`, neutral `scripts/catalog/sample-images/*.png`, sample data with one product with several images and one without; `db:seed` uploads.
- [ ] 7.3 RED: `tests/e2e/gallery.spec.ts` (and listing alt text): first image on card and detail; placeholder with current text; alt `<product>: <alt>` or `<product>, imagen 2 de 3`; choosing the third keeps `variante`, option links keep `imagen`; `aria-current`; keyboard only with visible focus; one image shows no controls; invalid or repeated `imagen` shows the first.
- [ ] 7.4 RED: a record whose file is missing keeps the page at 200, usable, with its alternative text.
- [ ] 7.5 GREEN then REFACTOR: `src/app/_components/{product-gallery.tsx,product-href.ts,product-card.tsx,product-detail.tsx,option-selector.tsx}` and `src/app/(catalog)/productos/[slug]/page.tsx`; links use `replace`, `scroll={false}`, `prefetch={false}`.
- [ ] 7.6 Visual and accessibility check at 360 px and 1280 px, screenshots outside the repository.
- [ ] 7.7 [P] Update `README.md` and `openspec/config.yaml`.
- [ ] 7.8 Gate. Commit `feat(catalog): add product image gallery`.

## Phase 8: Slice 6a - Demo File, Validation, Example

- [ ] 8.1 Add `/demo/` to `.gitignore` before any demo file exists; verify with `git check-ignore demo/catalog.json`. Add pinned `zod` (dev).
- [ ] 8.2 RED: `tests/scripts/demo-file.test.ts` (temporary folder, fictional data only): each error reports its location; unknown keys and stock per variant rejected; negative price, repeated combination, bad slug, unknown category, forbidden claim; missing file or photo named; photo over 5 MB or content not matching extension; file names with separators or `..` rejected.
- [ ] 8.3 GREEN: `scripts/catalog/demo-file.ts` (format version 1, `placeholderStock` as the only stock and named as a placeholder, `priceArs` to centavos, optional brand, subcategory, options, images; forbidden-claim list).
- [ ] 8.4 [P] RED then GREEN: `scripts/catalog/demo-example/**` (fictional catalog and neutral photo) validates with no uncommitted file; a product without options stays without options.
- [ ] 8.5 [P] Document the file format and placeholder stock in `README.md`; update `openspec/config.yaml`.
- [ ] 8.6 Gate. Commit `feat(demo): add demo file validation and example`.

## Phase 9: Slice 6b - Load, Removal, Notice

- [ ] 9.1 RED: `tests/db/demo.test.ts` (fictional data only): non-local target and stack down exit non-zero and change nothing (load and removal); invalid file or missing photo changes neither rows nor objects; example loads and is browsable through the adapter.
- [ ] 9.2 RED: load twice gives the same ids, values and order without duplicates; edited file drops removed products; `sample` products removed; `db:seed` refused while demo exists; setup and reset never load demo data.
- [ ] 9.3 RED: brand and subcategory shared with a `store` product survive load, removal and a second load unchanged, with a warning if the file differs; `store` slug conflict refused; removal deletes demo rows and `demo/` objects only, keeps local files, succeeds with nothing to remove.
- [ ] 9.4 GREEN: load and removal in `scripts/catalog/{cli,store,images}.ts` (design load sequence, reachability of database, API and Storage, rollback of new uploads); add `demo:load` and `demo:remove` to `package.json`.
- [ ] 9.5 RED then GREEN: `isDemo()` in `src/domain/catalog/repository.ts`, the contract and both adapters (true only with a visible `demo` product; `origin` never on `Product`).
- [ ] 9.6 RED: `tests/e2e/demo-notice.spec.ts`: sample notice; demonstration notice on listing, category, subcategory and product after loading the example; sample notice after removal and seed (reload pages).
- [ ] 9.7 GREEN: async `src/app/(catalog)/layout.tsx` with both notice texts from the design.
- [ ] 9.8 Verify test independence: record test results with no `demo/catalog.json`; place an invalid one (only if none exists), rerun all test commands, expect identical results, then delete it.
- [ ] 9.9 Verify the README flow from a reset database: `demo:load -- scripts/catalog/demo-example/catalog.json`, check site, `demo:remove`, `db:seed`.
- [ ] 9.10 [P] Document demo commands, reload-before-screenshot and that reset and tests may remove demo data in `README.md`; update `openspec/config.yaml`.
- [ ] 9.11 Gate, plus `npm ci` with a clean lockfile and `npm run lint`, `typecheck`, `npm test`, `build` with Docker stopped. Commit `feat(demo): load and remove local demo catalog`.

## Phase 10: Local Demo Content (no commit)

Everything here stays in git-ignored `demo/`. Nothing from it goes into tracked files or memory entries.

- [ ] 10.1 **[USER]** Provide the client's public catalog as a local file in `demo/`.
- [ ] 10.2 Confirm `git status` lists nothing under `demo/`. Transcribe the catalog into `demo/catalog.json`: only what the source states, no invented sizes or colors, placeholder stock, descriptions without health or performance claims.
- [ ] 10.3 Extract photos into `demo/images/` if their quality allows; otherwise omit images and tell the user.
- [ ] 10.4 Manually compare names, prices and options with the source and review every description; list doubts for the user.
- [ ] 10.5 Run `npm run demo:load`, reload the site, confirm the demonstration notice and spot-check pages. To run tests afterwards: `demo:remove`, tests, `demo:load`.
- [ ] 10.6 **[USER]** Review the loaded demo before taking screenshots or videos; no publication.

## Scenario Coverage

CP = catalog-persistence, CB = catalog-browsing, DC = demo-catalog, PT = project-tooling.

| Scenario | Tasks |
|----------|-------|
| CP: data change on next request; status change takes effect | 3.4 |
| CP: one suite, two sources | 2.8, 2.10 |
| CP: new values by data only | 5.8 |
| CP: unknown state; stored order; variant keeps id | 1.9 (order also 2.10) |
| CP: invalid price or stock | 1.9 |
| CP: invalid category assignment | 5.2 |
| CP: incomplete draft hidden | 1.10, 1.13 |
| CP: published without active variant | 1.13, 2.8 |
| CP: hidden products and child records unreadable | 1.13, 6.3 |
| CP: published data readable | 1.12, 6.3 |
| CP: stock read denied; availability follows stock | 1.14 |
| CP: every write rejected | 1.14, 4.3, 6.3 |
| CP: no privileged credential | 2.1, 3.8 |
| CP: stored image served | 6.5, 7.3 |
| CP: draft images not discoverable; missing image file | 6.3; 7.4 |
| CP: database unavailable; failure vs unknown; no config at run time | 3.5, 3.7 |
| CP: no config at build time | 3.8 |
| CP: fresh database | 2.12, 7.2 |
| CB: one category only; shared category URL; category with no products | Existing `categories.spec.ts`, `empty-category.test.ts`, kept green at 3.3; 5.6 |
| CB: without subcategory; parent with descendants; subcategory only | 5.4, 5.6 |
| CB: empty or unknown subcategory; reaching a subcategory | 5.6 |
| CB: opens listing; listing without products | Existing `listing.spec.ts` and `product-grid.test.ts`, kept green at 3.3 |
| CB: brand and first image | 4.5, 7.3 |
| CB: no brand, subcategory or image; optional data absent | 4.5, 5.6, 7.3 |
| CB: shared product URL; all out of stock; single variant; keyboard selection; screen reader; home to product; returning | Existing `product.spec.ts`, `home.spec.ts`, kept green at 2.7 and every gate; 7.6 |
| CB: image gallery; keyboard gallery | 7.3, 7.6 |
| CB: sample notice | Existing e2e, 9.6 |
| CB: demonstration notice; notice after removal | 9.6, 9.7 |
| CB: behaviors can be demonstrated | 4.4, 5.5, 7.2 |
| DC: setup without demo; valid load | 9.2; 9.1 |
| DC: non-local target; database not running | 9.1 |
| DC: files not commit candidates; example on fresh clone | 8.1; 8.4, 9.9 |
| DC: invalid entry; missing photo or file | 8.2, 9.1 |
| DC: load twice; edited file; demo alone; seed over demo | 9.2 |
| DC: return to fictional; remove beside data; nothing to remove | 9.3, 9.9 |
| DC: options not invented; stock placeholder | 8.3, 8.4, 9.6 |
| DC: manual content review | 10.4 |
| DC: tests without and with a demo file | 9.8 |
| PT: fresh install; install with Docker stopped | 1.2, 1.17, 9.11 |
| PT: all checks pass; dev server; failure reported | Gates; 3.8; every RED task |
| PT: Docker-free checks | 3.8, 9.11 |
| PT: database tests without database | 1.8 |
| PT: following README; demo instructions | 1.16, 3.9, 9.9, 9.10 |
| PT: local files and database state untracked | 1.3, 8.1, every gate |

**Unmapped scenarios:** none. **Partial coverage:** "listing without products" is proven at component level only; "fresh clone" scenarios are approximated on this machine (reset database, `npm ci`).
