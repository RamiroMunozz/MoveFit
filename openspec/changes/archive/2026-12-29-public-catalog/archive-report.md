# Archive Report: public-catalog

**Archived**: 2026-12-29
**Archived to**: `openspec/changes/archive/2026-12-29-public-catalog/`
**Branch**: `desarrollo` (local, not pushed)
**Store mode**: hybrid (OpenSpec files plus Engram topic `sdd/public-catalog/archive-report`)

## Final State at Close

Final-state facts come from the orchestrator launch prompt, which outranks intermediate snapshots.

- Tasks: 59 of 59 checked in `tasks.md` (observed in the archived file; none unchecked).
- Follow-up fix after apply: commit `d4a7323` (`fix(catalog): label an option sold out only when nothing is left`) changed the option selection rule, its tests, and the `catalog-browsing` spec. It is recorded at the end of `apply-progress.md`.
- Checks run by the orchestrator on the final code (reported, not re-run by the archive phase): lint exit 0, typecheck exit 0, `npm test` 104 passed, `npm run test:e2e` 55 passed.
- `sdd-verify` was not run. No `verify-report` exists for this change.
- Commits after `ed23b7a` are local and not pushed.

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| catalog-browsing | Created | Full spec copied from the delta, 19 requirements |
| domain-isolation | Updated | 1 requirement MODIFIED (Dedicated Business-Rule Directory), 3 requirements total |
| project-tooling | Updated | 1 requirement RENAMED then MODIFIED (Spanish Placeholder Home Page to Spanish Home Page With Catalog Entry), Purpose wording corrected from "what the empty application shows" to "what the home page shows", 9 requirements total |

Composition for `domain-isolation` and `project-tooling` ran through `gentle-ai sdd-archive-compose`, which exited zero for both. The `catalog-browsing` spec was copied mechanically because no main spec existed.

## Requirement Headers

Before (main specs at archive start):

- domain-isolation: Dedicated Business-Rule Directory; Framework-Independent Business Rules; Automated Boundary Enforcement
- project-tooling: Reproducible Installation; Project Commands; Meaningful Initial Tests; Spanish Placeholder Home Page; Contributor README; Repository Hygiene; Existing Project Files Preserved; Accurate SDD Testing Configuration; Host Neutrality

After:

- domain-isolation: Dedicated Business-Rule Directory; Framework-Independent Business Rules; Automated Boundary Enforcement
- project-tooling: Reproducible Installation; Project Commands; Meaningful Initial Tests; Spanish Home Page With Catalog Entry; Contributor README; Repository Hygiene; Existing Project Files Preserved; Accurate SDD Testing Configuration; Host Neutrality
- catalog-browsing (new): Catalog Organization; Visibility of Products and Variants; Product Listing; Category Pages; Price Display in ARS; Listing Price; Product Detail; Variant Selection; Initial Variant Selection; Nonexistent Option Combinations; Exact Stock Is Not Disclosed; Not-Found Responses; Catalog Navigation; Sample Data Notice and Content; Sample Data Coverage; Accessible Browsing; Mobile Usability; Current Catalog Data; Source-Independent Catalog Behavior

No requirement was lost. The only header change is the RENAMED entry.

## Archive Contents

- proposal.md: present
- design.md: present
- specs/: present (catalog-browsing, domain-isolation, project-tooling)
- tasks.md: present, 59/59 complete, 0 unfinished
- apply-progress.md: present (intermediate snapshot)
- verify-report: absent (verification not run)

## Engram Observations Referenced

- #389 `sdd/public-catalog/state` (decision: split into public-catalog and catalog-persistence)
- #390 `sdd/public-catalog/explore`
- #391 `sdd/public-catalog/proposal`
- #394 `sdd/public-catalog/spec`
- #395 `sdd/public-catalog/design`
- #396 `sdd/public-catalog/tasks`
- #397 `sdd/public-catalog/apply-progress`

The file under `specs/` is authoritative. Engram #394 is an older copy of the spec and is not updated by this archive; see Risks.

## Unfinished Work and Follow-ups

These are not part of this change and are not implemented here:

- Change `catalog-persistence`: Supabase, RLS, images. Not started.
- The project owner must create `.env.example` in that change.
- Product assumptions are not yet confirmed by the owner.
- Brand assets, photos and real product data are pending.
- ESLint 9 is not supported by npm.
- No CI.
- No screen reader run was performed.
- No page-level test for empty states.

## Risks

- Engram topic `sdd/public-catalog/spec` (#394) still holds the pre-archive copy of the spec. It was not re-synced because the content must be carried as model-generated text, which the mechanical copy contract forbids. The file under `openspec/specs/` is the source of truth.
- The composed main specs carry the delta's `(Previously: ...)` annotations as written in the delta. They were not stripped.
