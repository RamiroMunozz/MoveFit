# Tasks: Project Foundation

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 500-650 authored; 6,000-8,000 generated (mostly lockfile) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 (units 1-2) -> PR 2 (units 3-4) |
| Delivery strategy | auto-chain |
| Chain strategy | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

The user chose `stacked-to-main` on 2026-12-29.

### Line estimate (additions plus deletions)

| Part | Authored | Generated |
|------|----------|-----------|
| Unit 1: scaffold | 50-80 | Lockfile 6,000-8,000; untouched scaffold 100-150; binary favicon |
| Unit 2: domain boundary | 190-240 | Lockfile updates |
| Unit 3: home page | 80-120 | Lockfile updates |
| Unit 4: close | 100-130 | None |
| Task progress updates in this file | 80-90 | None |
| PR 1 total (with its progress updates) | 280-360 | Most of the lockfile |
| PR 2 total (with its progress updates) | 220-300 | Small |

The baseline commit (`.gitignore` and `openspec/`, roughly 900-1,100 lines) has no diff base. It is reported separately and is not part of either PR.

### Suggested Work Units

All four commits stay on one local branch, `feature/project-foundation`, whatever the PR split.

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 1 | Pinned, buildable scaffold | PR 1 | `npm run typecheck` and `npm run lint` | `npm run build`, then `npm run dev` and request the home page | Revert the scaffold commit |
| 2 | Enforced domain boundary | PR 1 | `npm test` | `npm run lint` against a temporary violating file | Revert the boundary commit |
| 3 | Spanish placeholder page | PR 2 | `npm run test:e2e` | Same command: production build in Chromium | Revert the home page commit |
| 4 | README and accurate SDD configuration | PR 2 | `npm test` | `npm ci` plus every script, then a local fresh clone | Revert the close commit |

## Conventions

- Run phases and tasks in order. Only tasks marked `(P)` may run in parallel with the adjacent `(P)` tasks.
- Trace tags: `PT` = project-tooling spec, `DI` = domain-isolation spec, `D#` = design decision, `A#` = design assumption.
- If an assumption is false, apply the "If false" action in the design and record it. Never use `--force` or `--legacy-peer-deps`.
- No push, PR or other remote operation is authorized. No commit carries AI attribution or `Co-Authored-By` trailers.
- Before each commit, inspect the staged list. Record the commit identity and command results in the apply progress.

## Phase 1: Baseline (on `main`, sequential)

- [ ] 1.1 Confirm Git recognizes the repository, `main` has no commits and the Git identity is configured. If any check fails, stop and ask. [Design: Delivery Order]
- [ ] 1.2 Create `.gitignore` with every entry group in design Decision 8, without `.vercel` and without creating an env example. [PT: Repository Hygiene; D8]
- [ ] 1.3 Verify with `git check-ignore -v` that sample env, dependency, build, test output and local tool state paths are ignored. [PT: Local files stay untracked]
- [ ] 1.4 Stage only `.gitignore` and `openspec/`, confirm the staged list, and commit `chore: add project baseline`. Report its size separately. [Design: Delivery Order]

## Phase 2: Scaffold (unit 1, exempt from TDD)

- [ ] 2.1 Create and switch to the local branch `feature/project-foundation` from the baseline commit. [Design: Delivery Order]
- [ ] 2.2 (P) A7: record `node -v` and `npm -v`; stop and report if Node is outside the planned `engines` range. [D1; A7]
- [ ] 2.3 (P) A1, A2: run `npm view typescript@5.9.3 version`, and query the newest ESLint 9.x, `@types/node` 22.x and React 19 type versions. [D1; A1, A2]
- [ ] 2.4 (P) A3: run `npx create-next-app@16.5.3 --help` and confirm every flag in design Decision 2. [D2; A3]
- [ ] 2.5 Generate the `movefit` project in a new temporary folder outside the repository with the confirmed flags; answer optional prompts with No. [D2]
- [ ] 2.6 Record a file list with hashes of `openspec/` (read-only), `.atl/` (read-only) and `.claude/` (read-only), stored outside the repository. [PT: Existing Project Files Preserved]
- [ ] 2.7 Copy only the allow-list: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/favicon.ico`. Stop if a destination exists. Merge any useful entry into `.gitignore` by hand. [D2]
- [ ] 2.8 In `package.json`, pin all direct dependencies exactly per Decision 1, set `engines.node`, and add the `dev`, `build`, `start`, `lint` and `typecheck` scripts. [PT: Project Commands; D1, D7]
- [ ] 2.9 Remove the remote font from `src/app/layout.tsx` and `src/app/globals.css` in favor of system `font-sans`; use the object plugin form in `postcss.config.mjs`; add build and test output folders to the ignores in `eslint.config.mjs`. Keep `next.config.ts` free of host options. [D2, D8; PT: Host Neutrality]
- [ ] 2.10 Run `npm install` once to create `package-lock.json`. A2: require no `ERESOLVE` warning and `npm ls --all` exit 0. [PT: Reproducible Installation; A2]
- [ ] 2.11 Compare the lists and hashes from 2.6 again for `openspec/` (read-only), `.atl/` (read-only) and `.claude/` (read-only). Only when identical, delete the temporary folder. [PT: Scaffolding a non-empty folder]
- [ ] 2.12 A6: with no `.next/` or `next-env.d.ts` present, run `npm run typecheck` before any build; exit 0. [D7; A6]
- [ ] 2.13 Run `npm run lint` (must really lint files), then `npm run build` (A1, A4 for Next.js); both exit 0. [PT: All checks pass; A1, A2, A4]
- [ ] 2.14 Start `npm run dev`, request the home page, confirm it is served, then stop the server. [PT: Development server serves the application]
- [ ] 2.15 Commit `build: scaffold Next.js application with pinned versions`. [D1, D2]

## Phase 3: Domain Boundary (unit 2, strict TDD)

Focused command for every RED, GREEN and REFACTOR: `npm test`. Failing runs must exit non-zero; record them. A config load error or a `fatal` lint message is not a valid RED.

### Setup

- [ ] 3.1 Add `vitest` 5.1.2 and the `test` script to `package.json` and `package-lock.json`; create `vitest.config.mts` per Decision 5 (node environment, test include, `@` alias, 30-second timeout). Require no `ERESOLVE` warning and `npm ls --all` exit 0. [PT: Meaningful Initial Tests; D5; A2, A4]

### Cycle 1: a framework import is reported

- [ ] 3.2 RED: create `tests/architecture/domain-boundary.test.ts` using the ESLint API with the real configuration and virtual paths; assert a `next/link` import in the domain yields a severity 2 `no-restricted-imports` error and no `fatal` message. A5: confirm no parse or type-information failure. Expected failure: no `no-restricted-imports` message is reported. [DI: Framework import is rejected; D5; A5]
- [ ] 3.3 GREEN: add the `movefit/domain-boundary` block last in `eslint.config.mjs` with a pattern that rejects every import; `npm test` passes. A2: the `regex` and `caseSensitive` options are accepted. [DI: Automated Boundary Enforcement; D4; A2]

### Cycle 2: allow-list

- [ ] 3.4 RED: in `tests/architecture/domain-boundary.test.ts`, assert that the two allowed forms in Decision 4 (same-folder and domain-alias imports) produce no boundary message. Add rejection cases for React, Supabase, Node built-ins, app aliases, every parent-segment escape form, type-only imports and re-exports, plus a nested domain path. Expected failure: only the allowed cases fail, because they are rejected. [DI: Compliant module, Infrastructure import, Violation in a nested directory; D4]
- [ ] 3.5 GREEN: replace the pattern in `eslint.config.mjs` with the allow-list expression from Decision 4; all cases pass. [DI: Framework-Independent Business Rules; D4]
- [ ] 3.6 Add the scope guard to `tests/architecture/domain-boundary.test.ts`: `next/link` stays allowed in `src/app/example.tsx`. It passes immediately; report it as a regression guard, not as a RED. [DI: Framework used outside the directory; D5]

### Cycle 3: indirect imports and JSX

- [ ] 3.7 RED: assert `no-restricted-syntax` errors for dynamic `import()`, `require`, `import x = require()`, import types and JSX in the domain. Expected failure: no `no-restricted-syntax` message is reported. Edit `tests/architecture/domain-boundary.test.ts`. [DI: Framework-Independent Business Rules; D4]
- [ ] 3.8 GREEN: add the `no-restricted-syntax` selectors from Decision 4 to `eslint.config.mjs`; all cases pass. [DI: Automated Boundary Enforcement; D4]

### Cycle 4: inline disabling

- [ ] 3.9 RED: in `tests/architecture/domain-boundary.test.ts`, assert that a forbidden import under an `eslint-disable` comment is still an error. Expected failure: the violation is hidden. [DI: Automated Boundary Enforcement; D4]
- [ ] 3.10 GREEN: set `linterOptions.noInlineConfig` on the domain block in `eslint.config.mjs`; all cases pass. [D4]

### Refactor, document and check

- [ ] 3.11 REFACTOR: table-drive repeated cases in `tests/architecture/domain-boundary.test.ts` without removing assertions; `npm test` stays green. [D5]
- [ ] 3.12 Create `src/domain/README.md` with the import rule and the limits it cannot catch. Add no code or stubs. [DI: Dedicated Business-Rule Directory; D3, D4]
- [ ] 3.13 Manual lint-failure check: create temporary `src/domain/tmp-check/nested/violation.ts` importing `next/link` and a Supabase client; confirm `npm run lint` exits non-zero and names the file and both imports. Delete `src/domain/tmp-check/` and confirm lint passes. [DI: Automated Boundary Enforcement scenarios]
- [ ] 3.14 Run `npm run typecheck`, `npm run lint` and `npm run build`; all exit 0. Commit `build(domain): enforce framework-free import boundary`. [PT: All checks pass]

## Phase 4: Home Page (unit 3, strict TDD)

- [ ] 4.1 Add `@playwright/test` 1.66.1 and the `test:e2e` script to `package.json` and `package-lock.json`; create `playwright.config.ts` per Decision 6. Run `npx playwright install chromium`. Require no `ERESOLVE` warning and `npm ls --all` exit 0. [PT: Project Commands; D6, D7]
- [ ] 4.2 RED: create `tests/e2e/home.spec.ts` asserting `lang="es-AR"`, title `MoveFit`, a single `h1` reading `MoveFit`, the text `Sitio en construcción` and no links. Run `npm run test:e2e`. Expected failure: an assertion on language, title, heading or text against the served scaffold page. Build, port or browser failures do not count. [PT: Spanish Placeholder Home Page, Meaningful Initial Tests; D6]
- [ ] 4.3 GREEN: edit `src/app/layout.tsx` and `src/app/page.tsx` to meet the contract; `npm run test:e2e` passes. [PT: Visitor opens the home page, No premature or default content; D6]
- [ ] 4.4 REFACTOR: remove leftover scaffold styles or markup from `src/app/globals.css` and `src/app/page.tsx` if any; `npm run test:e2e` stays green. Skip with a note if nothing remains. [PT: No premature or default content]
- [ ] 4.5 A8: after the run, confirm no process is listening on port 3100. If one is, change the server command in `playwright.config.ts` to start Next.js directly and rerun. [D6; A8]
- [ ] 4.6 Run `npm test`, `npm run typecheck` and `npm run lint`; all exit 0. Commit `feat(home): add Spanish placeholder page`. [PT: All checks pass]

## Phase 5: Close (unit 4, documentation exempt from TDD)

- [ ] 5.1 (P) Create `README.md` with prerequisites, `npm ci`, Chromium install, every command and the domain import rule. [PT: Contributor README; DI: Directory is identifiable]
- [ ] 5.2 (P) Update `openspec/config.yaml` with the real commands (testing, apply and verify sections), runner status, layer availability and project state; coverage and formatter stay unavailable. [PT: Accurate SDD Testing Configuration; D7]
- [ ] 5.3 Final verification: record `git status`, remove `node_modules/`, `.next/`, `next-env.d.ts` and test output, then run `npm ci`; it exits 0 and leaves `package-lock.json` unchanged. [PT: Install from a fresh clone]
- [ ] 5.4 Run in order `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`; all exit 0 on the recorded Node version, and port 3100 is free. Every command recorded in the config exists. [PT: All checks pass, Configuration matches the project; A6, A7, A8]
- [ ] 5.5 Confirm no host package, host file, host link or edge declaration exists, no env file or local tool state is tracked, `git check-ignore -v` still matches, and `src/domain/` (read-only) holds only its README. [PT: Host Neutrality, Repository Hygiene; DI: Directory is identifiable]
- [ ] 5.6 Protected-folder comparison against the baseline commit: `openspec/` (read-only) differs only by the config update and SDD progress artifacts; `.atl/` (read-only) and `.claude/` (read-only) remain present and untracked, unchanged by this change's commands. [PT: Existing Project Files Preserved]
- [ ] 5.7 Commit `docs: add contributor README and record project commands`. [PT: Contributor README]
- [ ] 5.8 Clone the local repository branch into a new temporary folder and follow only the README to install and test; then delete the clone. Fix any gap in `README.md` with a follow-up `docs` commit. [PT: Following the README]
- [ ] 5.9 Report authored and generated line counts per unit and per PR slice; report any slice above 400 authored lines without shrinking code, tests or docs. [Proposal: Success Criteria]
