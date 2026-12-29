# Domain

Business rules live here. Today `catalog/` holds the catalog rules: amounts in
ARS centavos and their format, product and variant invariants, availability,
the listing price and variant selection. The cart and the WhatsApp order message
are future work.
This folder stays independent of the framework and the infrastructure.

## Import rule

A module in `src/domain`, including its subfolders, may only import:

- `./...` (the same folder or below)
- `@/domain/...`

The specifier must not contain `..`. To reach a sibling folder, use the alias:
`@/domain/pricing/money`, not `../pricing/money`.

Everything else is rejected: framework, UI and infrastructure packages, Node
built-ins, other app aliases, `import()`, `require`, `import x = require()`,
`import("...").Type` and JSX. The same rule applies to `import type` and
re-exports. `eslint-disable` comments have no effect in this folder.

`npm run lint` checks the files; `npm test` checks that the rule still works.
The rule is defined in `eslint.config.mjs`.

## What the rule cannot catch

Review has to catch these:

- Framework or I/O use through globals (`fetch`, `process`, `window`), `eval`
  or ambient types.
- A change to the `@/*` mapping in `tsconfig.json`, a symlink, or an edit that
  weakens the lint block.
- Violations when nobody runs lint. `next build` does not lint, and there is no
  CI yet.

If the domain needs a pure library later, add it to the allow-list in a
reviewed change.
