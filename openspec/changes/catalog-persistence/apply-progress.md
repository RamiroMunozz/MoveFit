# Apply Progress: Catalog Persistence

**Mode**: Strict TDD (`npm test`, Vitest)
**Delivery**: ordered commits on `desarrollo` (stacked-to-main), `exception-ok` for slice 2a. Slice 1 is committed as `5adb652`, `9ce3220` and `de919ef`. No commits made by the agent.
**Done**: 1.1 to 1.16, 2.1 to 2.13, and the 2.14 gate. **Open**: the user's commit for slice 2a (`feat(catalog): add supabase adapter and catalog writer`); `npm ci` with Docker stopped (1.17). **Next**: slice 2b (3.1).

## V0 (task 1.2): passed

| Item | Command | Observed |
|------|---------|----------|
| CLI pinned, installs with `npm ci` | `npm install --save-dev --save-exact supabase@3.8.0`, `npm ci` | Exit 0, `supabase --version` 3.8.0, lockfile unchanged, no install script needed |
| Config file | `supabase init` | `supabase/config.jsonc` (not `config.toml`), plus `supabase/.gitignore` and `supabase/README.md` |
| `start` | `supabase start` | Exit 0; containers db, kong, rest, storage, auth |
| `status` | `supabase status -o env` | Exit 0; names `API_URL`, `DB_URL`, `REST_URL`, `GRAPHQL_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `JWT_SECRET` |
| `stop` keeps data | Throwaway table, `stop`, `start` | Row still present |
| `db reset` is local only | `db reset --help`, `db reset` | Local by default (`--remote` needed otherwise), project not linked, throwaway table gone, other container unchanged |
| PostgreSQL | `show server_version` | 17.12 |
| Readiness after reset | REST and Storage requests right after the CLI returned | Both answered on the first try; reset took 13 s |
| Memory (idle) | `docker stats` | About 356 MiB across the five containers |
| Disk | `df -h /c` | 25 GB free before, 21 GB after |
| Services disabled | `config.jsonc` | realtime, studio, local mail server, S3 protocol, vector storage, edge runtime, analytics, SQL seed (pooler was already off) |

**Finding**: `auth` must stay enabled. With it disabled, `status` printed no publishable or secret key.

## TDD Cycle Evidence

| Task | Test file | Layer | Safety net | RED | GREEN | Triangulate | Refactor |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.2 | none | Tooling | 104/104 | Skipped: verification gate | V0 table | Skipped: structural | None needed |
| 1.3 | none | Config | N/A | Skipped: config only | `git status` clean of local state | Skipped: structural | None needed |
| 1.4 | none | Config | 104/104 | Skipped: config only | Scripts run | Skipped: structural | None needed |
| 1.5, 1.6 variables and local-only rule | `tests/scripts/env.test.ts` | Unit | N/A (new) | `Cannot find module '../../scripts/catalog/env'` | 18/18 | 3 local hosts, 10 refused targets, 2 missing-variable cases | None needed |
| 1.6 URL and driver disagreement | same | Unit | 18/18 | 2 failed: `Expected readLocalEnv to throw.` | 20/20 | `#` and trailing `?` | Query check folded into one test |
| 1.6 reachability | same | Unit | 20/20 | 7 failed: `assertReachable is not a function`, message `undefined` | 27/27 | 200, 401, 503, closed API port, failing database, default database probe | None needed |

After 1.6: `npm test` 131/131 (10 files), `npm run lint` exit 0, `npm run typecheck` exit 0.

## Work Unit Evidence

| Evidence | Value |
|----------|-------|
| Focused test | `npm test -- tests/scripts/env.test.ts`: 27 passed |
| Runtime harness | `assertReachable` with values from `supabase status`, run with `tsx`: prints the "not running" message with the stack stopped, "reachable" with it running. `npm run db:stop`, `db:start`, `db:reset` exit 0 |
| Rollback boundary | `supabase/`, `scripts/catalog/env.ts`, `tests/scripts/env.test.ts`, `tests/db/`, `vitest.db.config.mts`, the `vitest.config.mts`, `README.md`, `package.json` and lockfile changes, the `.gitignore` block |

## Task 1.8

| Check | Observed |
|-------|----------|
| `npm test -- tests/scripts/env.test.ts` (loader) | RED: 5 failed (`loadLocalEnv is not a function`, `ENV_FILES` undefined). GREEN: 32/32 |
| `tests/db/environment.test.ts` | Guard: 4 tests, passed on first run with a corrected database URL |
| `npm run test:db`, stack running, user's files | Exit 1, "not running" message: database check returns `3D000` |
| `npm run test:db`, `SUPABASE_DB_URL` overridden from `status` | 4/4, exit 0 |
| `npm run test:db`, stack stopped | Exit 1, "The local database is not running. Start Docker and run npm run db:start." |
| `npm test`, stack stopped | 136/136 (database tests excluded) |
| V4: `tsx` resolves `@/`; `postgres` runs and rolls back one transaction | Temporary probe, all true; probe removed |
| V4: `process.loadEnvFile` keeps a set variable | Unit test and the override run |
| Missing env file | Unit test: the message names the missing variables |
| `lint`, `typecheck`, `build` | Exit 0 |

Vitest does not load the `.env` files into `process.env` itself; only `loadLocalEnv` does.

## V0 and design deviations

- The config file is `supabase/config.jsonc`; design and task 1.2 expect `config.toml`.
- `auth` stays enabled although the application does not use it: the CLI creates the publishable and secret keys only then.
- `db:*` scripts do not opt out of CLI telemetry: a cross-platform way needs a wrapper script. The README names `npx supabase telemetry disable`.
- A wrong database URL produces the same "not running" message as a stopped stack.

## Notes for later tasks

- The default database probe is unit tested only for failure; success is covered by the runtime harness.
- `npm ci` was run after adding the CLI. After task 1.4 only `npm ci --dry-run` was run; task 1.17 repeats the full check.
- npm 11.20 warns that `esbuild@0.28.2` (from `tsx`) has a `postinstall` not covered by `allowScripts`. Not approved; `tsx` runs.
- The CLI has telemetry enabled by default. Most agent commands set `DO_NOT_TRACK=1`; a few status calls and the `db:stop` and `db:start` runs of task 1.8 may not have.
- The local ports 54321 and 54322 are published on all interfaces.

## Part two (tasks 1.9 to 1.17)

### Reachability fix

A side that does not answer keeps the message of design Decision 8. A refusal names the variable: `SUPABASE_DB_URL` with the code (class 28, 3D000) or `SUPABASE_PUBLISHABLE_KEY`.

The local gateway answers `/rest/v1/` and `/auth/v1/settings` with 200 for a wrong key or none, so the key is checked against `/storage/v1/bucket` (400 for an unknown key). The part-one test "API accepts the publishable key" used the settings endpoint and proved nothing; it now uses Storage.

### TDD Cycle Evidence (part two)

| Task | Test file | RED | GREEN | Triangulation and notes |
|------|-----------|-----|-------|-------------------------|
| Fix: refusals | `tests/scripts/env.test.ts` | 6 failed of 40 | 40/40 | 401, 403, three SQLSTATE codes, both refused, starting, one side down |
| Fix: wrong key on local gateway | same | 4 failed of 42 | 42/42 | Real stack: wrong database name, password and key each named |
| 1.9 tables | `tests/db/schema.test.ts` | 57 failed, relations missing | | |
| 1.9 constraints | same | Bare tables: 39 failed, 18 passed | 57/57 | Guards: stable variant id, stored order |
| 1.10 publication | same | 9 failed | 70/70 | Deferred check proven by a two-statement transaction |
| 1.11 top categories | same | 1 failed | 71/71 | Single case |
| 1.12 to 1.14 access | `tests/db/access.test.ts` | Permissive state (default grants, no RLS): 31 failed of 108 with 1.15. Locked state: 9 failed of 31. `using (true)` policies: 6 failed of 31 | 112/112 | Guards: helper not callable through the API |
| 1.15 guard | `tests/db/schema.test.ts` | 5 failed in the permissive state | 112/112 | Also covers sequences and functions |
| 1.16 docs | none | Skipped: documentation | n/a | |

No refactoring step changed code after GREEN.

### V1 to V3

- **V1**: passed. `price_centavos` arrives as a JSON number, exact at 9007199254740991. No conversion needed.
- **V2**: passed, no fallback. The helper is owned by `postgres`, as are the tables (RLS not forced), so it bypasses RLS. RPC gives PGRST202 (public) and PGRST106 (private). Policies work with no grant on `is_active`.
- **V3**: the publishable key maps to `anon`; so does a request with no key. The secret key maps to `service_role`, which has no privileges on catalog tables. Row limit 1000 (`api.max_rows`), observed: 1000 of 1004 rows returned.

### What anon can read

- `categories`: id, slug, name, position (all rows).
- `products`: id, slug, name, description, category_id, option_names, position, origin (published with an active variant).
- `variants`: id, product_id, option_values, price_centavos, in_stock, position (active, of a visible product).
- Outside `public`, platform defaults: the REST root description of those three tables; auth settings flags; `storage.*` tables are granted but have RLS and no policy (bucket list is empty); `extensions.pg_stat_statements*` and `supabase_functions.*` carry grants but their schemas are not exposed by the API. GraphQL is not enabled.

### Work Unit Evidence (part two)

| Evidence | Value |
|----------|-------|
| Focused test | `npm run test:db`: 112 passed (3 files) |
| Runtime harness | `db:reset` from the migration, then API requests with the publishable key |
| Rollback boundary | `supabase/migrations/*_base.sql`, `tests/db/{schema,access}.test.ts`, `tests/db/support.ts`, the reachability change in `env.ts` and its tests, README and config context; then `npm run db:reset` |

### Gate

With the project stack stopped: `npm ci` exit 0 and lockfile unchanged (Docker stayed on), lint, typecheck, `npm test` 146/146 and build pass, `test:db` fails with the "not running" message. Running, after `db:reset`: lint, typecheck, `npm test` 146/146, `test:db` 112/112, build, `test:e2e` 55/55. The site is still served from memory.

### Size

About 1,260 authored changed lines (estimate for the whole slice was 380): tests are about 960, the migration 179. Possible split: the reachability fix alone (about 170), then the schema and access rules. Splitting those two further needs the migration in two files.

- New tables in `public` get default grants to the API roles; the structural guard catches a missing revoke.
- Top categories have positions 0, 1, 2; the slice 2a writer must use the same.

## Slice 2a (tasks 2.1 to 2.14)

Safety net before changes: `npm test` 146/146, `npm run test:db` 112/112.

### TDD Cycle Evidence

| Task | Test file | RED | GREEN | Triangulation and notes |
|------|-----------|-----|-------|-------------------------|
| 2.1, 2.2 config | `tests/adapters/supabase/config.test.ts` | Missing module | 5/5 | Each missing variable, both, secret key |
| 2.3 client | `tests/adapters/supabase/client.test.ts` | Missing module; then 4 fetch calls instead of 1 on a timeout | 3/3 | Database and Storage; `db.retry: false` |
| 2.4 to 2.6 adapter | `tests/adapters/supabase/catalog.test.ts` | Missing module | 15/15 in the folder | API errors on all three reads; malformed row in list and by slug |
| 2.7 origin, UUIDs | `tests/adapters/in-memory/sample-catalog.test.ts` | `expected undefined to be 'sample'` | `npm test` 162/162 | `test:e2e` 55/55 |
| 2.8 contract | `tests/db/catalog.test.ts` | Missing `scripts/catalog/store` | 24/24 | No assertion changed |
| 2.9, 2.10 guard, writer | same | Same missing module (first test of the unit) | 24/24 | Mutation: without the guard, 3 tests fail |
| 2.11, 2.12 seed, CLI | same | 7 failed (`seedCatalog is not a function`, CLI module not found) | 31/31 | Mutation: unfiltered delete, 2 fail; no transaction, 2 fail |
| 2.13 docs | none | Skipped: documentation | n/a | |

No refactoring step changed code after GREEN.

### Work Unit Evidence

| Evidence | Value |
|----------|-------|
| Focused test | `npm run test:db -- tests/db/catalog.test.ts`: 31 passed |
| Runtime harness | `npm run db:reset`, `npm run db:seed`: 6 published and 1 draft `sample` products, three `store` top categories, no demo rows, guard passes |
| Rollback boundary | `src/adapters/supabase/`, `scripts/catalog/{store,cli}.ts`, `db:seed`, `tests/adapters/supabase/`, `tests/db/{catalog.test,global-setup,support}.ts`, `origin` and UUID ids with their test updates, README and config context; then `npm run db:reset` |

### Gate

Stack running: lint, typecheck, `npm test` 162/162, `test:db` 143/143, build, `test:e2e` 55/55 (one worker). The site is still served from memory. The stack was left running with the fictional catalog.

### V4 (fetch part): passed

The custom `fetch` reaches database and Storage calls. The library retries failed reads by default (3 more attempts), and a `fetch` timeout counts as retryable, so `db.retry` is `false`.

### Deviations

- The guard also stops on a `store` category that is not one of the three top categories as inserted (added or changed by hand). Design Decision 7 ignores top categories; without this, clearing would destroy such a row.
- `CatalogSeed.origin` is required, so the contract seed and two other test seeds gained one data line. Task 2.8 calls the contract read-only; no assertion changed.
- `db:seed` also deletes unused `sample` categories left by an interrupted test run.

### Notes for later tasks

- `db:seed` does not yet refuse while demo products exist (task 9.2).
- `db:reset` is still the plain CLI command; it leaves no sample products until `db:seed` (slice 2b).
- After the contract has run, the top category rows were written by the writer, so the schema test that compares the migration with the sample catalog proves the migration only on a freshly reset database (run there: 77/77).
- `listProducts` is not paginated; the API returns at most 1000 rows.

