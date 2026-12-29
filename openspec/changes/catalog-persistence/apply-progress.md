# Apply Progress: Catalog Persistence

**Mode**: Strict TDD (`npm test`, Vitest)
**Delivery**: slice 1 of 9, ordered commits on `desarrollo` (stacked-to-main). Slice 1 is committed in two parts, because it would exceed 400 authored lines: part one is 1.2-1.8 (`chore(db): add local supabase tooling`), part two is 1.9-1.17. No commits made by the agent.
**Done**: 1.1 (user), 1.2 to 1.6, 1.8. **Open**: 1.7 (user), `SUPABASE_DB_URL` is wrong. **Next**: close 1.7, then 1.9 to 1.17.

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
- Part one is about 505 authored lines without the lockfile, CLI-generated files and `openspec/` files, so it is over 400 by itself. `env.ts` and its test are 379 of them.
