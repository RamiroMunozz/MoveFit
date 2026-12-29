# Archive Report: project-foundation

**Change**: project-foundation
**Archived on**: 2026-12-29
**Archive folder**: `openspec/changes/archive/2026-12-29-project-foundation/`
**Branch**: `feature/project-foundation`
**Artifact store**: hybrid (OpenSpec files and Engram topic keys)

## Final State at Close

- Tasks: 48 of 48 checked in `tasks.md` (0 unfinished). This is the highest-ranked source for completion.
- Commits (local only, nothing pushed):
  - `f1891cd` chore: add project baseline (main)
  - `d148e83` build: scaffold Next.js application with pinned versions
  - `40751f2` build(domain): enforce framework-free import boundary (PR 1 slice)
  - `4c5e623` feat(home): add Spanish placeholder page
  - `1dd4903` docs: add contributor README and record project commands
  - `66f1370` docs(sdd): record foundation completion (PR 2 slice)
- Authored lines: PR 1 383, PR 2 227.
- Checks reported by the orchestrator at close, on commit `66f1370` (launch-prompt final-state facts, not re-executed during archive): lint exit 0; typecheck exit 0; `npm test` 23 passed; `npm run test:e2e` 3 passed; port 3100 free afterwards. The build ran inside the e2e step.
- Verification: no `verify-report` artifact exists and no separate `sdd-verify` phase was run. Verification is therefore limited to the orchestrator's reruns listed above.

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `domain-isolation` | Created | `openspec/specs/domain-isolation/spec.md`. Full spec copied from the change; main spec did not exist. 3 requirements. |
| `project-tooling` | Created | `openspec/specs/project-tooling/spec.md`. Full spec copied from the change; main spec did not exist. 9 requirements. |

Both copies were made with `cp` and confirmed with `diff -r` (empty).

## Engram Observation IDs (traceability)

| Artifact | Topic key | Observation ID | Note |
|----------|-----------|----------------|------|
| proposal | `sdd/project-foundation/proposal` | 383 | |
| spec | `sdd/project-foundation/spec` | 384 | |
| design | `sdd/project-foundation/design` | 385 | |
| tasks | `sdd/project-foundation/tasks` | 386 | Authoritative for completion; 48/48 checked |
| state | `sdd/project-foundation/state` | 387 | Chain strategy decision and apply start |
| apply-progress | `sdd/project-foundation/apply-progress` | 388 | Intermediate snapshot: reports all tasks complete |
| verify-report | `sdd/project-foundation/verify-report` | none | Not found; no verification phase was run |

## Deviations and Notes (historical, from apply-progress)

These are recorded from the apply-progress snapshot (observation 388) and the change folder. They describe the state at apply time.

- The scaffolder was rerun with flags that disable Cache Components, agent files, React compiler, and agent feedback.
- Turbopack emits a `@tailwindcss/turbopack` loader instead of `postcss.config.mjs`; the design setup was kept.
- `--empty` produced no `favicon.ico`, so none was added.
- `next dev` writes `AGENTS.md`; `next.config.ts` disables it and the generated file was deleted.

## Unfinished Work and Open Findings

- Unfinished tasks: none (48 of 48 checked).
- ESLint 9: npm reports `eslint@9.39.5` as no longer supported. The design kept ESLint 9. Upgrading is a separate change.
- `npm ls` lists `@emnapi/runtime` and `tslib` as extraneous; the command exits 0.
- No CI is configured.
- Hosting is undecided.
- Pull requests and push require explicit user authorization. Nothing was pushed at archive time.

## Contradictions

None observed between the tasks artifact, the launch-prompt final-state facts, and apply-progress.
