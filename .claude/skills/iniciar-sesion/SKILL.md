---
name: iniciar-sesion
description: "Trigger: iniciar sesión, arrancamos, ponete al día, seguimos con MoveFit. Load the current project context and brief the user."
license: Apache-2.0
metadata:
  author: "RamiroMunozz"
  version: "1.0"
---

## Activation Contract

Run at the start of a MoveFit session, before any other project work.

## Hard Rules

- Read only: no edits, commits, branch changes, `git fetch` or `git push`.
- Trust the repository over the logbook and memory when they disagree, and report the difference.
- Never read `.env*` files.
- Do not start the next stage until the user confirms, unless their message already asks for it.

## Decision Gates

| Finding | Action |
|---------|--------|
| Uncommitted changes | List them, do not touch them, and ask whose they are if unclear |
| Commits missing from `origin/desarrollo` | Say how many, and that this reflects the last known remote state |
| Current branch is not `desarrollo` | Report it before proposing work |
| Active folder in `openspec/changes/` besides `archive/` | Read its `tasks.md` and `apply-progress.md`; resume there |
| Logbook missing or older than the latest commits | Say so and rebuild the picture from git and `openspec/` |

## Execution Steps

1. Read `docs/bitacora.md` in full.
2. Run `git status --short --branch`, `git log --oneline -10` and list `openspec/changes/`.
3. If Engram is available, call `mem_context` for project `movefit` and open the latest session summary. If not, continue without it.
4. Compare the sources and apply the decision gates.
5. Read specifications or code only when the next step needs them.

## Output Contract

Reply in the user's language, in under 15 lines:

- Where the project stands.
- What was done last.
- Unsaved or unpushed work, and any mismatch found.
- What is still needed from the store owner.
- The recommended next step, ending with one question to confirm it.

## References

- `../../../docs/bitacora.md`: roadmap, decisions, pending items and log.
- `../../../README.md`: commands and structure.
