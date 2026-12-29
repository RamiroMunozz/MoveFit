# Apply Progress: Public Catalog

Mode: Strict TDD (`npm test`). Delivery: auto-chain, work-unit slices on `desarrollo`; no branches or PRs.

## Unit 1a - Model and Listing Rules (tasks 1.1-1.14, complete)

Baseline before edits: lint and typecheck clean, `npm test` 23/23.

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 1.1-1.2 | `tests/domain/catalog/money.test.ts` | `Cannot find package '@/domain/catalog/money'` | 7/7 | 3 accepted and 4 rejected values |
| 1.3-1.4 | same | 4 failed, `expected '0' to be '$ 12.500,50'` (stub) | 11/11 | Added `MAX_SAFE_INTEGER`: failed with `...409,90` instead of `...409,91`; fixed with an exact decimal string, 12/12 |
| 1.5-1.6 | `tests/domain/catalog/product.test.ts` | `Cannot find package '@/domain/catalog/product'` | 2/2 | Options and no options |
| 1.7-1.8 | same | 8 failed, `expected [Function] to throw an error` | 12/12 | Checks split into named functions. Guards: `stock` not copied; values sharing text are not a repeat |
| 1.9-1.10 | `tests/domain/catalog/listing.test.ts` | `Cannot find package '@/domain/catalog/listing'` | 2/2 | Any and none available |
| 1.11-1.12 | same | 4 failed, `expected { amount: +0, from: false } to deeply equal ...` (stub) | 6/6 | `isAvailable` extracted |
| 1.13 | `src/domain/README.md` | N/A (docs) | N/A | N/A |
| 1.14 | gate | lint boundary test is a guard | lint, typecheck clean; `npm test` 53/53 | N/A |

A1: holds. Node's `es-AR` output is sign, U+00A0, `12.500,50`; no hand-written fallback needed.

Work unit evidence: focused `npm test -- tests/domain/catalog` 30/30; runtime harness N/A (pure domain, no runtime boundary); rollback: `src/domain/catalog/`, `tests/domain/catalog/`, `src/domain/README.md`.

Commit: `4dfe83a`.

## Unit 1b - Port, Adapter, Contract (tasks 2.1-2.6, complete)

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 2.1-2.2 | `tests/contract/catalog-repository.contract.ts` via `tests/adapters/in-memory/catalog.test.ts` | `Cannot find package '@/adapters/in-memory/catalog'` | 6/6 | Order differs from alphabetical |
| 2.3-2.4 | same | 6 failed, e.g. `expected [ [ 'S' ], [ 'M' ] ] to deeply equal [ [ 'M' ] ]` | 10/10 | Draft, archived, all inactive, one inactive |
| 2.5-2.6 | same | 1 failed, `expected [ 'available', 'available', ... ] to deeply equal [ 'out-of-stock', 'available', ... ]` | 17/17 | None needed. Guards: unknown slug, exact public keys |
| guard | `tests/adapters/in-memory/catalog.test.ts` | None (guard) | pass | Unknown category slug fails at adapter creation |

Gate: lint and typecheck clean, `npm test` 71/71. Focused `npm test -- tests/adapters`; runtime harness N/A (not wired to any page); rollback: `record.ts`, `repository.ts`, `src/adapters/`, `tests/contract/`, `tests/adapters/`.

Commit: `530a91f` (394 authored lines).

## Unit 1b, sample data (tasks 2.7-2.9, complete)

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 2.7-2.8 | `tests/adapters/in-memory/sample-catalog.test.ts` | `Cannot find package '@/adapters/in-memory/sample-catalog'` | 13/13 | One case per spec coverage item; None needed |
| 2.9 | gate | N/A | lint, typecheck, build clean; `npm test` 84/84 | N/A |

2.9 fallback applied: the sample data is its own commit (206 authored lines). Unit 1b totals 600, and moving the data to 2a (forecast ~285) would exceed 400 there.

Review of the sample content: seven fictional products, no brands, no health or performance claims, every description says it is a sample.

Work unit evidence: focused `npm test -- tests/adapters` 31/31; runtime harness N/A (not wired to any page); rollback: `sample-catalog.ts` and its test.

## Unit 2a - Listing (tasks 3.1-3.10, complete)

Safety net before edits: `npm test` 84/84, `npm run test:e2e` 3/3.

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 3.1-3.2 | `tests/app/product-grid.test.ts` | `Cannot find package '@/app/_components/product-grid'` | 1/1 | One product renders instead of the empty message, 2/2 (passed on first run) |
| 3.3-3.4 | `tests/e2e/listing.spec.ts` | 7/7 failed on the missing page, e.g. `Expected: "Productos \| MoveFit" Received: "MoveFit"` | 6/7; only `no-store` left | Six products cover single price, "Desde", inactive cheapest, out-of-stock cheapest, none available |
| 3.5 | same | `Expected substring: "no-store" Received string: "s-maxage=31536000"`; route report `○ /productos` | 7/7; route report `ƒ /productos` | No `force-dynamic` needed |
| 3.6 | full run | N/A (styling) | unit 86/86, e2e 10/10 | Tokens, 1/2/3 columns, focus outline; notice text balanced after the screenshot |

- A4: holds. Vitest renders `ProductGrid`, including `next/image`.
- A2: holds. Build, typecheck and lint resolve `server-only` without installation. A temporary client component importing the composition module made `next build` exit 1 with `'server-only' cannot be imported from a Client Component module`. Temporary code removed.
- 3.8: the build report shows `ƒ /productos`; no database or secret used.
- 3.9: screenshots at 360 and 1280 px, outside the repository; scroll width equals the viewport. Contrast: ink on surface 16.2, ink-muted on surface 7.1, ink-muted on surface-muted 6.1, ink on notice 12.5.

Work unit evidence: focused `npm run test:e2e -- tests/e2e/listing.spec.ts` 7/7; runtime harness: built app, `/productos` returns 200; rollback: `src/composition/`, `src/app/(catalog)/`, `src/app/_components/`, `globals.css`, the title template, the placeholder and both tests. Authored lines: 271.

### Deviation: visual direction

Refines design Decision 9 with the same token names and structure. The surface is white instead of warm off-white. Tokens: surface `#FFFFFF`, surface-muted `#E8EEEA`, ink `#12241B`, ink-muted `#4A5C52`, line `#C5D0C9`, accent `#0B6B3A`, accent-ink `#FFFFFF`, notice `#F6E27F`. Product name and price are large and heavy with tabular figures; products sit on flat image tiles without card borders or shadows.

## Unit 2b - Categories and not-found (tasks 4.1-4.4, complete)

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 4.1-4.2 | `tests/e2e/categories.spec.ts` | 9/9 failed, e.g. `Expected: 200 Received: 404` and `Expected: "Página no encontrada \| MoveFit" Received: "MoveFit"` | 9/9 | Three categories, four navigation states, two unknown URLs |
| 4.3 | `tests/app/empty-category.test.ts` | None (guard, passed on first run) | 2/2 | N/A |

- A5 (categories): holds. `notFound()` called from `generateMetadata` and the page returns 404 with the root not-found title; no fallback needed.
- 4.4: with every "Indumentaria" sample temporarily set to draft, the built category page returned 200 with the empty message and all four navigation links. Restored; `git diff` on the sample file is empty.
- 4.8 (category and not-found): screenshots at 360 and 1280 px, outside the repository; no horizontal scroll, focus outline visible.

Issue found: adding the navigation to the listing made the 3.3 price test count navigation entries as products (`Expected: 6 Received: 10`). The test now scopes to entries with a product heading. `npm run test:e2e -- --workers=1`: 19/19.

### Environment: parallel browsers stall on this machine

With three spec files, `npm run test:e2e` uses three workers, and each worker's first `page.goto` times out (30 s). The same stall happens with three Chromium instances against a plain Node server without Next.js; one browser at a time succeeds, and the app server answers the parallel asset load in under 80 ms. It is not caused by the application. `playwright.config.ts` was not changed (not named by any task); adding `workers: 1` there is the proposed fix.

## Unit 2b - Home entry (tasks 4.5-4.8 complete, 4.9 open)

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 4.5-4.6 | `tests/e2e/home.spec.ts` | 8 failed, e.g. `Expected: 4 Received: 0` links and `Received string: "MoveFitSitio en construcción"` | 12/12 | Four follow-link cases. Guards (passed on first run): document language, three 360 px scroll checks |

- 4.7: `next dev` served `/` with status 200, `lang="es-AR"`, the sentence and the listing link. Build report: `ƒ /`, `ƒ /categorias/[slug]`, `ƒ /productos`, `○ /_not-found`.
- 4.8: screenshots at 360 and 1280 px (also 640, 768, 1024), outside the repository. Fixed after review: three columns now start at `lg` (the longest category name would not fit a narrower tile), and the tiles are lower with larger names.
- 4.9: lint and typecheck clean, `npm test` 88/88, `npm run build` passes, `npm run test:e2e -- --workers=1` 28/28. Plain `npm run test:e2e`: 25 passed, 3 failed with `page.goto` timeout or `ERR_ABORTED` (environment stall above), so the task stays open.

Work unit evidence: focused `npm run test:e2e -- tests/e2e/categories.spec.ts tests/e2e/home.spec.ts` (categories 9/9, home 12/12); runtime harness: built app home, category and unknown URLs; rollback: category route, `category-nav.tsx`, `not-found.tsx`, home page, description and their tests. Authored lines: 274 (categories) + 142 (home) = 416, in two commits.

## Status

41 of 59 tasks complete (1.1-1.14, 2.1-2.9, 3.1-3.10, 4.1-4.8). Open: 4.9 (plain e2e command). Next after that: unit 3a, task 5.1.

## Task 4.9 closure (orchestrator)

Deviation from the design (which expected no configuration change): `playwright.config.ts` now sets `workers: 1`. The default parallel run was reproduced failing (9 failed, 19 passed, `page.goto` timeouts). With one worker, `npm run test:e2e` passed 28/28 in two consecutive runs. Lint, typecheck, `npm test` (88/88) and build also exit 0.

## Unit 3a - Detail with initial variant (tasks 5.1-5.8, complete)

Safety net before edits: `npm test` 88/88, `npm run test:e2e` 28/28.

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 5.1-5.2 | `tests/domain/catalog/selection.test.ts` | `Cannot find package '@/domain/catalog/selection'` | 5/5 | First available, none available, unknown id, two valid ids |
| 5.3, 5.5 | `tests/e2e/product.spec.ts` | 13 failed, 2 passed: e.g. `Expected: 200 Received: 404`; card click stayed on `/productos` | 15/15 | Six initial or requested variant cases |
| 5.4 guards | same | Unknown and draft 404 passed on first run. Stock and 360 px assert status 200 first, so they failed with the missing page | 15/15 | N/A |
| 5.6 | full run | N/A (styling) | unit 93/93, e2e 43/43 | Availability spacing and card focus outline adjusted after the screenshots |

- A5 (detail): holds. `notFound()` from the shared loader, also reached by `generateMetadata`, gives 404 with the root not-found title; no fallback needed.
- 5.6: the build report shows `ƒ /productos/[slug]`.
- 5.7: screenshots of an available and an out-of-stock product at 360 and 1280 px, plus keyboard focus on a detail link and a listing card, outside the repository. No horizontal scroll.
- The whole card is clickable through a stretched link on the product name, so the link name stays the product name.

Work unit evidence: focused `npm run test:e2e -- tests/e2e/product.spec.ts` 15/15; runtime harness: built app product, hidden and unknown URLs; rollback: detail route, `product-detail.tsx`, `selection.ts`, the card link and their tests. Authored lines: 356 (code and tests).

## Unit 3b - Variant selection and docs (tasks 6.1-6.9, complete)

| Task | Test file | RED observed | GREEN | Triangulate / Refactor |
|------|-----------|--------------|-------|------------------------|
| 6.1-6.2 | `tests/domain/catalog/selection.test.ts` | 7 failed on the stub, e.g. `expected [] to deeply equal [ [ 'Talle', ... ] ]` | 13/13 | Stocked and sold-out adjustment, single option. Guard: no options gives no groups |
| 6.3-6.4 | `tests/e2e/product.spec.ts` | 11 failed, 15 passed: missing option links (`locator.click: Test timeout`, `toHaveText` failed) | 26/26 | Keyboard, status node, history, missing and impossible combinations |
| 6.5 | same | Written before 6.4 and part of the same RED: no JavaScript, client-navigation response, touch flow | 26/26 | N/A |
| 6.6-6.7 | manual | N/A | screenshots and accessibility tree | N/A |
| 6.8 | docs | N/A | N/A | N/A |
| 6.9 | gate | N/A | lint, typecheck clean; `npm test` 101/101; `npm run test:e2e` 54/54; build passes | N/A |

- A3: holds. After selecting, the focused link keeps focus with a visible outline, the status node is the same one, and navigation is a client-side fetch. No client component fallback was needed, so selection works without JavaScript.
- Accessibility tree (Chromium): groups "Talle" and "Color" are named; status is `live=polite atomic=true`; the impossible value is a disabled link; the image has its alternative. The DevTools tree does not report `aria-current`; it is asserted on the DOM. No screen reader was run.
- 6.6: screenshots of selected, not-selectable and out-of-stock values at 360 and 1280 px, outside the repository. Selected: thick border, bold, fill. Not selectable: dashed border and line-through. Out of stock: "Sin stock" text.
- 6.9: every build route is dynamic except `/_not-found`; `src/domain/` has no cart or order logic. Docker was not needed.
- Addition beyond the design: an option value that leads to an out-of-stock variant shows "Sin stock" inside the control, so it is part of the link name.

Work unit evidence: focused `npm test -- tests/domain/catalog` and `npm run test:e2e -- tests/e2e/product.spec.ts` (26/26); runtime harness: built app, selection by keyboard, touch and without JavaScript; rollback: `option-selector.tsx`, its use in `product-detail.tsx`, `optionGroups`, their tests and the docs. Authored lines: about 226 (rules) + 272 (selector and end-to-end tests) + 36 (docs), in three commits because one feature commit would exceed 400.

## Final status

59 of 59 tasks complete. Nothing was pushed; all commits are on `desarrollo`.

## Follow-up: misleading "Sin stock" label (orchestrator)

Found while reviewing the screenshots: a first-option value was labeled "Sin stock" when its combination with the selected second value had none, even if another combination had stock. `OptionChoice` now carries `soldOut`, and the specification states the rule.

| Test | RED observed | GREEN |
|------|--------------|-------|
| `tests/domain/catalog/selection.test.ts` | 3 failed: `expected [ [ 'S', undefined ], ... ]` | 16/16 |
| `tests/e2e/product.spec.ts` | 1 failed with the previous component: received "Chocolate Sin stock" | 1/1, full run 55/55 |

The first browser RED was a build type error and was discarded; the row above is the valid one. Lint and typecheck exit 0; `npm test` 104/104.
