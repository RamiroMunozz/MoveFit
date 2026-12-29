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

## Status

33 of 59 tasks complete (1.1-1.14, 2.1-2.9, 3.1-3.10). Next: unit 2b, task 4.1. A5 not exercised yet.
