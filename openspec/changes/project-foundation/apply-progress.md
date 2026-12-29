# Apply Progress: Project Foundation

Mode: Strict TDD (runner: `npm test`, available from task 3.1). Delivery: auto-chain, stacked-to-main.
Slice: PR 1 = units 1-2 (tasks 1.1-3.14). All commits are local.

## Unit 1: scaffold (tasks 1.1-2.15, exempt from TDD)

- Baseline on `main`: `f1891cd chore: add project baseline` (9 files, 833 insertions; only `.gitignore` and `openspec/`).
- A1 holds: `typescript@5.9.3` exists; typecheck and build pass.
- A2 (versions): `eslint@9.39.5`, `@types/node@22.20.8`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`. No `ERESOLVE` warning; `npm ls --all` exit 0.
- A3 holds: every flag in design Decision 2 exists in `create-next-app@16.5.3`.
- A6 holds: `npm run typecheck` exit 0 with no `.next/` or `next-env.d.ts`.
- A7: `node -v` v26.12.1, `npm -v` 11.20.0 (inside `engines`).
- Protected folders: `openspec/`, `.atl/` and `.claude/` hashes identical before and after scaffolding.
- Checks: typecheck, lint (5 files linted, 0 warnings) and build exit 0; `npm run dev` served `/` with HTTP 200 and was stopped.

### Deviations from design

- Non-interactive scaffolding enables Cache Components and agent files by default, so the scaffolder was rerun with `--no-cache-components --no-agents-md --no-react-compiler --no-agent-feedback`.
- With Turbopack the template emits a `@tailwindcss/turbopack` loader instead of `postcss.config.mjs`. The design setup was kept: `@tailwindcss/postcss` 4.3.5, the template's `postcss.config.mjs`, and no loader in `next.config.ts`.
- `--empty` produces no `favicon.ico`, so none was added.
- The template loads no remote font, so `layout.tsx` and `globals.css` needed no font removal.
- `next dev` writes `AGENTS.md` on start. `next.config.ts` sets `agentRules: false` and `experimental.agentUpgrade: false`; the generated file was deleted.

### Notes

- npm reports `eslint@9.39.5` as no longer supported. The design keeps ESLint 9 for this change; plan the move to 10.
- `npm ls` lists `@emnapi/runtime` and `tslib` as extraneous but exits 0.

## Unit 2: domain boundary (tasks 3.1-3.14, strict TDD)

- Setup: `vitest` 5.1.2 (resolves `vite` 8.4.6). No `ERESOLVE` warning; `npm ls --all` exit 0. Before any test, `npm test` exit 1 with `No test files found`.
- A2 holds: `no-restricted-imports` accepts `regex` with `caseSensitive`.
- A4 holds: `npm run build` and `npm test` work with the object PostCSS form.
- A5 holds: virtual files lint with no `fatal` message.
- Manual check (3.13): with `src/domain/tmp-check/nested/violation.ts`, `npm run lint` exit 1, naming the file and both `next/link` and `@supabase/supabase-js`. After deletion, exit 0.
- Final checks: `npm ls --all`, lint, typecheck, `npm test` (23 passed) and build exit 0.

### TDD Cycle Evidence

All tests are in `tests/architecture/domain-boundary.test.ts` (integration layer, ESLint API).

| Task | Safety net | RED (`npm test`) | GREEN (`npm test`) | Triangulate | Refactor |
|------|-----------|------------------|--------------------|-------------|----------|
| 3.2-3.3 framework import | N/A (new file) | exit 1, 1 failed: no `no-restricted-imports` message (only `no-unused-vars`) | exit 0, 1 passed | Covered by cycle 2 | None needed |
| 3.4-3.5 allow-list | 1/1 | 2 failed, 13 passed: only the two allowed forms | 15 passed | 2 allowed and 13 rejected cases | None needed |
| 3.6 scope guard | 15/15 | None: regression guard, passed immediately | 16 passed | Single | None needed |
| 3.7-3.8 indirect imports and JSX | 16/16 | 6 failed, 16 passed: no `no-restricted-syntax` message | 22 passed | 6 cases | None needed |
| 3.9-3.10 inline disabling | 22/22 | 1 failed, 22 passed: violation hidden | 23 passed | Single | None needed |
| 3.11 refactor | 23/23 | None: refactor | 23 passed | N/A | Table-driven with `it.each` |

### Work Unit Evidence

| Unit | Focused test | Runtime harness | Rollback boundary |
|------|--------------|-----------------|-------------------|
| 1 | `npm run typecheck` and `npm run lint`, exit 0 | `npm run build` exit 0; `npm run dev` served `/` with HTTP 200 | Revert `build: scaffold Next.js application with pinned versions` |
| 2 | `npm test`, 23 passed | `npm run lint` against a temporary violating file, exit 1, then exit 0 | Revert `build(domain): enforce framework-free import boundary` |

## Remaining

Phases 4 and 5 (PR 2).

## PR 1 size (additions plus deletions)

| Part | Authored | Generated |
|------|----------|-----------|
| Unit 1 | 112 (46 code and config, 66 progress) | 7,101 lockfile; 82 untouched scaffold and template |
| Unit 2 | 271 (202 code, config and docs, 69 progress) | 746 lockfile |
| Total | 383 | 7,929 |
