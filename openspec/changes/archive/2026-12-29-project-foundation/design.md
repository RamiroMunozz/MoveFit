# Design: Project Foundation

## Technical Approach

Generate a minimal Next.js App Router project in a temporary folder, copy an allow-list of files into the repository, pin versions, then add Vitest and Playwright. Two behaviors are written test-first: the lint rule that isolates business rules (`domain-isolation`) and the Spanish placeholder home page (`project-tooling`).

**Evidence status.** Version ranges marked *registry* were read from npm metadata on 2026-12-29. No documentation tool was available during design, and nothing has been executed. Items tagged **[A#]** are assumptions that apply must verify; they are listed under [Assumptions to Verify](#assumptions-to-verify).

## Architecture Decisions

### Decision 1: Exact versions, conservative on TypeScript and ESLint

**Choice**: Pin direct dependencies exactly (no `^` or `~`), commit `package-lock.json`, and reproduce installs with `npm ci`.

| Package | Version | Basis |
|---|---|---|
| `next`, `eslint-config-next` | 16.5.3 | *registry*; keep both identical |
| `react`, `react-dom` | 19.3.1 | *registry*; keep both identical |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.5 | *registry* |
| `vitest` | 5.1.2 | *registry*; `vite` is resolved by npm within Vitest's range and fixed by the lockfile |
| `@playwright/test` | 1.66.1 | *registry* |
| `typescript` | 5.9.3 **[A1]** | `eslint-config-next` requires `>=4.8.4 <6.1.0`, so 7.x is excluded |
| `eslint` | newest 9.x **[A2]** | 10.x support in the transitive plugins is unverified |
| `@types/node` | newest 22.x | Lowest supported Node major, so types do not expose newer APIs |
| `@types/react`, `@types/react-dom` | newest 19.x | Match the React major |

Set `engines.node` to `^22.12.0 || ^24.0.0 || >=26.0.0`, the narrowest declared range (Vitest).

**Alternatives considered**: caret ranges (less explicit upgrades); TypeScript 6.0 (in range, but adds a major migration with no benefit here); TypeScript 7 or ESLint 10 forced with `--force` or `--legacy-peer-deps` (hides real incompatibility).

**Rationale**: The foundation should fail for our reasons, not a plugin's. Upgrades become separate, revertible changes.

**Verification in apply**: npm can downgrade a *transitive* peer conflict to a warning, so a successful install is not proof. Require all of: no `ERESOLVE` warning, `npm ls --all` exits 0, and `npm run lint` really runs. Stay on ESLint 9 for this change even if the plugins turn out to accept 10.

### Decision 2: Scaffold in a temporary folder, copy an allow-list

**Choice**: Do not run the scaffolder in the repository. It is expected to refuse a folder containing `openspec/` and `.claude/`, and the folder name `MoveFit` has capitals, which are invalid in an npm package name.

1. Run `npx create-next-app@16.5.3 --help` and confirm the flags **[A3]**.
2. In a new temporary folder outside the repository, generate a child folder named `movefit`:
   `npx create-next-app@16.5.3 movefit --ts --tailwind --eslint --app --src-dir --empty --import-alias "@/*" --use-npm --skip-install --disable-git`
   Answer any remaining prompt with No (React Compiler, agent instruction files).
3. Copy only: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, and `src/app/` (`layout.tsx`, `page.tsx`, `globals.css`, `favicon.ico`). If a destination already exists, stop instead of overwriting.
4. Merge useful `.gitignore` entries by hand (Decision 8). Do not copy `.git`, `node_modules`, the generated README, agent instruction files or `public/` samples.
5. Apply the pins, then run `npm install` once in the repository.
6. Compare the file lists and hashes of `openspec/`, `.atl/` and `.claude/` before and after. Only then delete the temporary folder.

Post-copy cleanup, before any test:

- Remove `next/font/google` from the layout and its variables from `globals.css`; use Tailwind's system `font-sans`. This prevents a remote font fetch at build time.
- Use the object form in `postcss.config.mjs`: `plugins: { "@tailwindcss/postcss": {} }`. Vite also reads this file and may reject the string-array form **[A4]**.

**Alternatives considered**: moving the protected folders aside (risks losing them); hand-writing every file (drifts from the official template).

**Rationale**: An allow-list makes overwriting protected files impossible by construction.

### Decision 3: A small layered structure

**Choice**:

```text
src/
  app/                    Next.js delivery: layout, page, global styles
  domain/                 Business rules, framework-free
    README.md             States the import rule (no code yet)
tests/
  architecture/
    domain-boundary.test.ts
  e2e/
    home.spec.ts
```

Later changes add `src/domain/<concept>/` (for example `cart`, `pricing`, `order`) and a folder for adapters when the first adapter exists. Neither is created now. Interfaces the domain needs are declared in the domain and implemented outside it. Dependencies point inward: `app -> domain`, never the reverse.

Unit tests live in `tests/`, not beside domain files, so the domain rule needs no exemption for importing `vitest`.

**Alternatives considered**: full hexagonal folders now (empty stubs); `src/features/<name>/domain` (more ceremony than a small store needs); colocated tests (would require a hole in the rule).

**Rationale**: One boundary carries the value: business rules stay testable without Next.js or Supabase. Concept-named folders make the structure describe the store. `src/domain/README.md` exists because Git does not track empty folders and the location is part of the contract.

### Decision 4: Enforce the boundary with an ESLint allow-list

**Choice**: Add one block to `eslint.config.mjs`, using ESLint core rules only. Inside `src/domain`, a module may import only `./...` or `@/domain/...`, and the specifier may not contain `..`.

```js
const domainBoundary = {
  name: "movefit/domain-boundary",
  files: ["src/domain/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
  linterOptions: { noInlineConfig: true },
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        regex: "^(?!(?:\\./|@/domain/)(?!.*\\.\\.))",
        caseSensitive: true,
        message: "src/domain may only import ./ or @/domain/ modules.",
      }],
    }],
    "no-restricted-syntax": ["error",
      "ImportExpression",
      "TSImportType",
      "TSImportEqualsDeclaration",
      "Identifier[name='require']",
      "JSXElement",
      "JSXFragment",
    ],
  },
};
```

The block goes last in the exported array so that nothing overrides it.

| Case in `src/domain` | Result |
|---|---|
| `./money`, `@/domain/pricing/money` | Allowed |
| `next/*`, `react`, `@supabase/*`, `node:*`, any other package | Rejected |
| `@/app/*` or any other alias target | Rejected |
| `../../app/page`, `./../../app/page`, `@/domain/../app/page` | Rejected |
| `../pricing/money` (stays inside the domain) | Rejected; use `@/domain/pricing/money` |
| `import type`, `export ... from`, `export * from` | Same rule as a value import |
| `import()`, `require`, `import x = require()`, `import("x").T` | Rejected, whatever the target |
| JSX | Rejected; it compiles to an implicit React import |
| `eslint-disable` comments | No effect |

Banning `..` is deliberate. The core rule sees the text of an import, not the resolved file, and whether `../x` escapes depends on folder depth. A depth-independent ban closes that gap without a resolver.

**What it cannot catch**:

- Framework or I/O use through globals (`fetch`, `process`, `window`), `eval`, or ambient types. Review must catch these.
- A change to the `@/*` mapping in `tsconfig.json`, a symlink, or an edit that weakens the lint block. The test in Decision 5 catches a weakened block, not a remapped alias.
- Violations when nobody runs lint. `npm test` proves that the rule works; only `npm run lint` checks the real files, and `next build` is not expected to lint. There is no CI in this change.

If the domain later needs a pure library, add it to the allow-list explicitly in a reviewed change.

**Alternatives considered**: a deny-list of frameworks (misses the next package added); `eslint-plugin-boundaries` or `dependency-cruiser` (resolve real paths, but add a dependency); a separate TypeScript project or npm workspace (stronger, but disproportionate).

### Decision 5: The first Vitest test exercises the real lint configuration

**Choice**: `tests/architecture/domain-boundary.test.ts` uses the ESLint Node API with `cwd` set to the repository root and no config override, so it loads the actual `eslint.config.mjs`. It calls `lintText(code, { filePath })` with virtual paths such as `src/domain/cart/example.ts`; no fixture is written to disk **[A5]**.

- **Rejected cases**: assert an error (severity 2) with the expected `ruleId`, not just any error.
- **Allowed cases**: assert no boundary-rule message.
- **Every case**: assert no `fatal` message, so a parse failure cannot look like a result. Use the same virtual path for allowed and rejected cases, so an ignored path cannot pass silently.
- **Scope guard**: `next/link` remains allowed in `src/app/example.tsx`.

`vitest.config.mts` sets `environment: "node"`, `include: ["tests/**/*.test.ts"]`, an alias from `@` to `./src`, and a 30-second test timeout because the first ESLint load is slow. No jsdom, Testing Library or coverage package is added.

**Alternatives considered**: a copy of the rule inside the test (proves nothing about the project); spawning the CLI on fixture files (slower, and fixtures would break `npm run lint`).

### Decision 6: Playwright runs Chromium against a fresh production build

**Choice**: `playwright.config.ts` uses `testDir: "tests/e2e"`, one Chromium project, `locale: "es-AR"`, `reporter: "list"` and:

| `webServer` option | Value |
|---|---|
| `command` | `npm run build && npm run start -- --hostname 127.0.0.1 --port 3100` |
| `url` and `baseURL` | `http://127.0.0.1:3100` |
| `reuseExistingServer` | `false` |
| `stdout` | `pipe`, so build failures are visible |
| `timeout` | 180 seconds |

**Alternatives considered**: the dev server (faster, but tests code that does not ship and has on-demand compilation delays); a prebuilt app (a stale build could fake RED or GREEN).

**Rationale**: Slower runs buy confidence in what ships. Port 3100 avoids a running dev server on 3000. If the port is occupied, the run fails rather than testing the wrong application. The `list` reporter never opens a report server, so the command terminates.

Browser setup is a documented one-time step: `npx playwright install chromium`.

**Placeholder page contract**: `<html lang="es-AR">`, title `MoveFit`, one `h1` reading `MoveFit`, and the text `Sitio en construcción`. No links, catalog, cart or branding. If the spec fixes different copy, the spec wins.

### Decision 7: npm scripts

| Script | Command | Note |
|---|---|---|
| `dev` | `next dev` | |
| `build` | `next build` | |
| `start` | `next start` | Requires a build |
| `lint` | `eslint . --max-warnings=0` | Warnings fail too |
| `typecheck` | `next typegen && tsc --noEmit` | Generates Next types first, so it works on a fresh clone **[A6]** |
| `test` | `vitest run` | Terminates; no watch mode |
| `test:e2e` | `playwright test` | Builds and starts the app itself |

`openspec/config.yaml` receives the real values: test `npm test`, end-to-end `npm run test:e2e`, build `npm run build`, linter `npm run lint`, type checker `npm run typecheck`. It also gets updated runner status, layer availability and project state. Coverage and formatter remain unavailable.

### Decision 8: Host neutrality and ignored files

**Choice**: Keep `next.config.ts` without host-specific options. Add no `@vercel/*` package, host configuration file, edge-runtime declaration or host link. The app runs anywhere `next build` and `next start` run.

Root `.gitignore`:

| Group | Entries |
|---|---|
| Dependencies | `node_modules/` |
| Build | `.next/`, `out/`, `build/`, `next-env.d.ts`, `*.tsbuildinfo` |
| Secrets | `.env*`, `!.env.example`, `*.pem` |
| Test output | `test-results/`, `playwright-report/`, `blob-report/`, `coverage/` |
| Local tool state | `.claude/settings.local.json`, `.atl/`, `.codegraph/` |
| Noise | `npm-debug.log*`, `.DS_Store` |

Drop the generated `.vercel` entry. Do not create `.env.example`; no variable is needed. Add the build and test output folders to ESLint's ignores as well.

## Delivery Order and TDD

| Step | Content | TDD status |
|---|---|---|
| 0. Baseline | `.gitignore` and `openspec/`, committed locally on `main` | Exempt: no behavior |
| 1. Scaffold | Decisions 1 and 2, scripts, cleanup; build, lint and typecheck pass | Exempt: generated files and configuration |
| 2. Domain boundary | Vitest configuration, then the cycles below, `src/domain/README.md` | RED required |
| 3. Home page | Playwright configuration, then the cycle below | RED required |
| 4. Close | README, `openspec/config.yaml`, full verification from `npm ci` | Exempt: documentation |

**Boundary cycles**

1. RED: a `next/link` import in the domain is not reported. GREEN: a rule that rejects every import.
2. RED: `./money` and `@/domain/pricing/money` are now wrongly rejected. GREEN: the allow-list expression, with the relative and alias escape cases still rejected.
3. RED: dynamic import, `require`, import types and JSX are not reported. GREEN: `no-restricted-syntax`.
4. RED: an `eslint-disable` comment hides a violation. GREEN: `noInlineConfig`.

The scope guard for `src/app` passes from the start. Report it as a regression guard and do not claim a RED for it.

**Home page cycle.** RED: the scaffold page builds and is served, and the test fails on the language, heading or text assertion. A build, port or browser failure does not count as RED. GREEN: edit the layout and page.

**Baseline commit.** Before it, confirm that Git recognizes the repository, that `main` has no commits, and that the staged list contains only `.gitignore` and `openspec/`. If the Git identity is not configured, stop and ask. Later slices branch from this commit. The baseline is planning material that no diff can be compared against, so report its size separately. Nothing is pushed; publishing `main` as a PR base needs separate authorization.

Each step from 1 to 4 is a candidate slice. The tasks phase makes the final split and reports authored and generated lines separately.

## Data Flow

```text
npm test          -> Vitest -> ESLint API -> eslint.config.mjs -> verdict per virtual file
npm run lint      -> ESLint CLI ----------> eslint.config.mjs -> verdict on real files
npm run test:e2e  -> Playwright -> next build -> next start :3100 -> Chromium -> home page
```

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `.gitignore` | Create | Decision 8 |
| `package.json` | Create | Scaffold plus pins, engines and scripts |
| `package-lock.json` | Create | Generated by npm |
| `tsconfig.json`, `next.config.ts` | Create | Scaffold output |
| `postcss.config.mjs` | Create | Scaffold, object plugin form |
| `eslint.config.mjs` | Create | Scaffold, output ignores and the domain block |
| `vitest.config.mts` | Create | Decision 5 |
| `playwright.config.ts` | Create | Decision 6 |
| `src/app/layout.tsx`, `src/app/page.tsx` | Create | Spanish placeholder |
| `src/app/globals.css`, `src/app/favicon.ico` | Create | Scaffold, without remote font variables |
| `src/domain/README.md` | Create | Import rule and its limits |
| `tests/architecture/domain-boundary.test.ts` | Create | Boundary rule test |
| `tests/e2e/home.spec.ts` | Create | Home page test |
| `README.md` | Create | Prerequisites, setup, commands, directory rule |
| `openspec/config.yaml` | Modify | Real commands and state |

No file is deleted.

## Interfaces / Contracts

There are no runtime APIs or domain types in this change. The contracts are the npm scripts (Decision 7), the import rule (Decision 4) and the placeholder page (Decision 6).

## Testing Strategy

| Layer | What to Test | Approach |
|-------|-------------|----------|
| Unit | Nothing | No business logic exists, and none is invented |
| Integration | Domain import rule | Vitest and the ESLint API against the real configuration |
| E2E | Document language, title, heading and Spanish text | Playwright, Chromium, production build |
| Manual checks | Clean install, all scripts, ignored files, protected folders | `npm ci`, each script's exit code, `git check-ignore -v`, before/after comparison |
| Manual checks | `npm run lint` fails on a real violation | Add a temporary nested domain file importing `next/link`, confirm a non-zero exit and that the output names the file and import, then delete the file |

## Threat Matrix

The only process integration is Playwright starting a fixed local command. It takes no external input, binds to loopback, and fails if its port is occupied. No code automates Git, PRs or file classification, so every row is N/A and needs no task.

| Boundary | Applicability |
|---|---|
| Documentation-like paths | N/A: nothing classifies or executes files by name |
| Git repository selection | N/A: no code invokes Git |
| Commit state | N/A: commits are manual steps, not automation |
| Push state | N/A: no push is authorized or automated |
| PR commands | N/A: no PR automation is added |

## Migration / Rollout

No data migration or deployment. Commit each step separately and revert in reverse order. Keep `openspec/`, `.atl/` and `.claude/` in every rollback.

## Assumptions to Verify

| ID | Assumption | Check in apply | If false |
|---|---|---|---|
| A1 | TypeScript 5.9.3 exists and satisfies Next.js and typescript-eslint | `npm view typescript@5.9.3 version`, then typecheck and build | Use the newest version inside `<6.1.0` that passes |
| A2 | ESLint 9.x satisfies every installed plugin, and its `no-restricted-imports` accepts `regex` with `caseSensitive` | `npm ls --all`, then lint and the boundary test | Report the conflict; do not force the install |
| A3 | The listed scaffolder flags exist in 16.5.3 | `--help` output | Use the documented equivalent and record it |
| A4 | The object PostCSS form works in both Next.js and Vite | Build and `npm test` | Set an inline empty PostCSS config in Vitest |
| A5 | The generated ESLint config lints virtual files, meaning it needs no type information | Boundary test shows no `fatal` message | Write temporary files during the test and always remove them |
| A6 | `next typegen` creates all types needed on a fresh clone | `npm run typecheck` before any build | Run typecheck after build and document the order |
| A7 | Everything runs on Node 26.12.1 | Run every script | Propose a supported Node version to the user |
| A8 | Playwright stops the server process tree on Windows | Port 3100 is free after the run | Start Next.js directly instead of through npm |

ESLint 9 may already be close to or past its maintenance window (not confirmed). Plan the move to 10 as a separate change once plugin support is verified.

## Open Questions

None blocks the tasks phase.

- [ ] Hosting provider: needed before production, not for this change.
- [ ] Changing the local Node version: needed only if A7 fails.
