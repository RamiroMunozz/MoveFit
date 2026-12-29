---
name: cerrar-sesion
description: "Trigger: cerrar sesión, cerramos la sesión, terminamos por hoy. Update the logbook, commit it and save the session summary."
license: Apache-2.0
metadata:
  author: "RamiroMunozz"
  version: "1.0"
---

## Activation Contract

Run when the user ends a MoveFit session. Asking how to close one is not a request to run it.

## Hard Rules

- Never push; give the user the command.
- Commit only `docs/bitacora.md`. Never stage other changes.
- Record only what happened. Mark checks that failed or were not run, and never tick an item without evidence.
- The repository may be public: no secrets, phone numbers, emails, customer data or machine paths in the logbook.
- Write the logbook in neutral Spanish. Use a conventional commit without AI attribution.
- Keep earlier log entries; correct one only if it is wrong.

## Decision Gates

| Finding | Action |
|---------|--------|
| Uncommitted work besides the logbook | Leave it, log it as unfinished and tell the user |
| Agent or command still running | Report it and ask whether to wait before closing |
| Entry for today already exists | Extend it instead of adding another |
| Nothing changed this session | Skip the logbook edit and commit |
| Current branch is not `desarrollo` | Do not commit; tell the user |

## Execution Steps

1. Run `git status --short --branch` and `git log --oneline origin/desarrollo..HEAD`, then review the session.
2. Update `docs/bitacora.md`: date, current state, next step, roadmap, decisions with reasons, assumptions, pending items, and a dated entry placed first in the log.
3. Read the diff and check it against the hard rules.
4. Commit with `git commit -m "docs: update project logbook" -- docs/bitacora.md`.
5. If Engram is available, call `mem_session_summary` for project `movefit`. If it fails, say so and continue.

## Output Contract

Reply in the user's language, in under 12 lines:

- What was achieved and what was left unfinished.
- The logbook commit, or why there is none.
- Number of unpushed commits and `git push origin desarrollo`, if any.
- The next step and what to bring for it.
- `/exit` to leave, and `/iniciar-sesion` for next time.

## References

- `../../../docs/bitacora.md`: the file to update.
