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

## Status

23 of 59 tasks complete (1.1-1.14, 2.1-2.9). Next: unit 2a, task 3.1. No deviation from the design beyond the decimal-string detail in `formatArs` (exactness for very large amounts). Not exercised yet: A2-A5.
