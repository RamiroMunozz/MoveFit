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
