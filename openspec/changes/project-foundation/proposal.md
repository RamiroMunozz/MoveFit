# Proposal: Project Foundation

## Intent

Deliver a runnable, tested, empty application so that every later change can follow strict TDD.

MoveFit is greenfield: there is no `package.json`, source code or test runner. The user requires strict TDD, so RED/GREEN evidence must be possible before any business logic is written. This change delivers only that foundation. The public catalog is the next change.

## Scope

### In Scope

- Next.js + TypeScript + Tailwind CSS scaffold, managed with npm.
- Vitest and Playwright configured, each with one meaningful passing test.
- npm scripts for development, lint, typecheck, unit tests, end-to-end tests and build.
- A directory structure that keeps business rules (future cart, pricing, WhatsApp order message) free of framework imports, with automatic enforcement if it is cheap.
- A minimal, neutral placeholder home page. UI copy is in Spanish, neutral professional register, for an Argentina-facing store.
- `.gitignore` covering env files, dependencies, build and test output, and local tool state.
- `.env.example` only if a variable is actually needed. None is expected.
- A short README: prerequisites, setup, commands, directory rule.
- Test, build and quality commands filled in within `openspec/config.yaml`.

### Out of Scope

- Catalog, cart, pricing and WhatsApp order logic, including empty stubs for them.
- Admin panel.
- Supabase project, schema and client.
- Online payments (not part of v1).
- Deployment and hosting configuration.
- Final branding.
- Formatter, coverage tooling and CI: not requested for this change.

## Capabilities

### New Capabilities

- `project-tooling`: a contributor can install, run, lint, typecheck, test and build the project with documented npm commands; the placeholder home page is the observable target of the end-to-end test.
- `domain-isolation`: business-rule code lives in a dedicated location and does not import framework or infrastructure code; violations are detected automatically if enforcement is cheap.

### Modified Capabilities

None. `openspec/specs/` contains no specs yet.

## Approach

1. **Verify compatibility first.** Check the current Next.js, Vitest and Playwright releases against the installed Node version before fixing versions. Record the versions used and commit the lockfile.
2. **Scaffold without losing existing files.** Prefer the official Next.js scaffolder. If it refuses the non-empty folder, generate in a temporary empty folder and copy the result in, leaving `openspec/`, `.atl/` and `.claude/` untouched.
3. **Add test runners before custom behavior.** Generated files and tool configuration cannot be test-driven. Once the runners work, write the placeholder page and boundary rule test-first, with an observed RED.
4. **Enforce the boundary with existing tooling.** Prefer an import restriction in the scaffold's linter over a new dependency. The design phase chooses the mechanism and directory names.
5. **Keep the first tests honest.** Playwright checks that the placeholder home page renders its Spanish content. Vitest should cover something real in this change, such as the boundary rule rejecting a framework import, and must not invent business logic.
6. **Avoid host lock-in.** Use no host-specific packages, configuration or APIs. Vercel was the intended host, but its Hobby plan is limited to personal, non-commercial use, so hosting stays undecided.

**Delivery:** auto-chain, at most 400 authored changed lines per PR, excluding generated files. The tasks phase forecasts size and defines slices. No push, PR or other remote operation is authorized.

## Affected Areas

Exact source paths are set in the design phase.

| Area | Impact | Description |
|------|--------|-------------|
| `package.json`, `package-lock.json` | New | Dependencies and scripts |
| Next.js, TypeScript, Tailwind and lint configuration | New | Scaffold output plus the boundary rule |
| Vitest and Playwright configuration | New | Test runners |
| Application source | New | Root layout and placeholder home page |
| Business-rule directory | New | Location and import rule only, no business logic |
| Test files | New | One Vitest test and one Playwright test |
| `.gitignore`, `README.md` | New | Repository hygiene and setup guide |
| `openspec/config.yaml` | Modified | Actual commands, tool availability and project state |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Current Next.js, Vitest or Playwright releases may not support Node 26 (unverified) | Medium | Check each tool's supported versions, then run every script. If one fails, report it and propose a supported Node version rather than bypassing the check |
| The scaffolder refuses the non-empty folder or overwrites files | Medium | Verify its behavior first; use the temporary-folder path from step 2 |
| `main` has no commits, so there is no base for a branch diff or a chained PR | High | Plan a small baseline commit before slicing; publishing it needs separate user authorization |
| Generated files obscure the review size | Medium | Separate scaffold output from authored changes and report both counts |
| Local files in `.claude/` or `.atl/` are committed by accident | Medium | Ignore local settings and tool state before the first commit; inspect the staged files |
| Playwright browser downloads fail or are slow | Low | Install only the browser needed; document the step in the README |

## Rollback Plan

There are no users, data or deployments, so rollback is limited to the repository.

- **Before committing:** delete only the files this change created, plus `node_modules` and build and test output. Restore `openspec/config.yaml` to its original content; it is untracked today, so the baseline commit must include it before it is edited.
- **After committing locally:** revert this change's commits in reverse order, back to the baseline commit. Each slice must be revertible on its own.
- **Single incompatible tool:** replace or repin that tool in its own commit and keep the rest of the scaffold.

`openspec/`, `.atl/` and `.claude/` must survive any rollback.

## Dependencies

- Node.js and npm installed locally (observed: Node v26.12.1, npm 11.20.0, on Windows 11).
- Access to the npm registry and the Playwright browser download during apply.
- No Supabase account, hosting account or secret is required.

## Open Questions

None of these blocks specs or design.

- **Hosting:** which host will be used, given the Vercel Hobby restriction? Needed before production.
- **Node version:** if Node 26 proves incompatible, is changing the local Node version acceptable? Needed only if verification fails.

## Success Criteria

- [ ] A clean `npm ci` succeeds from the committed lockfile.
- [ ] The lint, typecheck, `npm test`, `npm run test:e2e` and build commands all exit successfully on the development machine.
- [ ] Vitest and Playwright each run at least one meaningful test, and each test was observed failing before it passed.
- [ ] If boundary enforcement is included, a framework import in the business-rule directory fails an automated check. If it is omitted, the design records why.
- [ ] The home page shows neutral placeholder content in Spanish, with no catalog, cart or branding features.
- [ ] Env files are ignored by Git, and no secret or local tool state is tracked.
- [ ] The README is enough to install, run and test the project from a fresh clone.
- [ ] `openspec/config.yaml` contains the real test, build and quality commands, and no longer reports the runner as pending.
- [ ] No host-specific dependency or configuration is present.
- [ ] Each review slice stays within 400 authored changed lines, excluding generated files.
