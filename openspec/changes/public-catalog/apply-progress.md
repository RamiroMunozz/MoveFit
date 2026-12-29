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
