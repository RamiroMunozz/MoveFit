# Tasks: Public Catalog

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | About 1,640 authored lines in six units, each at most about 400 |
| 400-line budget risk | High for the whole change; per unit Medium for 1b, Low to Medium for the rest |
| Chained PRs recommended | Yes, as sequential work-unit slices (no PRs are opened) |
| Suggested split | 1a, 1b, 2a, 2b, 3a, 3b, committed in order on `desarrollo` |
| Delivery strategy | auto-chain, resolved as work-unit slices committed to `desarrollo` |
| Chain strategy | stacked-to-main (see branch model) |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

**Branch model (user decision, overrides the PR wording in proposal and design):** the repository has only `main` and `desarrollo`. All work is committed on `desarrollo`: no feature branches, no stacked PRs, no push. `stacked-to-main` above is only the closest allowed guard value for ordered slices; it creates no branch or PR and merges nothing into `main`.

| Unit | Forecast lines | Budget risk | Visible result |
|------|----------------|-------------|----------------|
| 1a Model and listing rules | ~285 | Low | None |
| 1b Port, adapter, contract, sample data | ~360 | Medium | None |
| 2a Listing | ~285 | Low | Listing page |
| 2b Categories, home entry, not-found | ~265 | Low | Browsing by category |
| 3a Detail with initial variant | ~230 | Low | Product pages |
| 3b Variant selection, docs | ~215 (more if the A3 fallback applies) | Medium | Complete catalog |

### Suggested Work Units

| Unit | Delivery | Focused test command | Runtime harness | Rollback boundary (revert in reverse order) |
|------|----------|----------------------|-----------------|---------------------------------------------|
| 1a | Commits on `desarrollo` | `npm test -- tests/domain/catalog` | N/A: pure domain, no runtime boundary | `src/domain/catalog/`, its tests, domain README |
| 1b | Commits on `desarrollo` | `npm test -- tests/adapters` | N/A: not wired to any page yet | Records, port, adapter, contract suite, sample data |
| 2a | Commits on `desarrollo` | `npm run test:e2e -- tests/e2e/listing.spec.ts` | Built app, listing page, route report | Composition, listing route, components, tokens, placeholder |
| 2b | Commits on `desarrollo` | `npm run test:e2e -- tests/e2e/categories.spec.ts tests/e2e/home.spec.ts` | Built app, home, category and unknown URLs | Category route, nav, not-found, home page and its test |
| 3a | Commits on `desarrollo` | `npm run test:e2e -- tests/e2e/product.spec.ts` | Built app, product and hidden URLs | Detail route, detail component, `selectVariant`, card link |
| 3b | Commits on `desarrollo` | `npm run test:e2e -- tests/e2e/product.spec.ts` | Built app, selection by keyboard, touch and no JavaScript | Option selector, `optionGroups`, docs |

## Working Rules

- Strict TDD. Observe RED before GREEN and record the command and failure. A valid RED is a failed assertion, or a missing module for the first test of a unit. A build, port or browser failure does not count.
- For a new export in an existing module, the RED task may add a signature-only stub so the failure is an assertion.
- A test marked **guard** passes on first run by design. Do not claim RED for it.
- Do not import `src/composition/catalog.ts` from Vitest tests.
- Commit only after GREEN, with tests and docs beside the behavior. Conventional commits, no AI attribution or `Co-Authored-By`.
- Count authored additions plus deletions per unit. If over about 400, report it; never drop tests or compress code to fit.

## Phase 1: Unit 1a - Model and Listing Rules

- [x] 1.1 RED: create `tests/domain/catalog/money.test.ts` rejecting negative, fractional and unsafe-integer centavos with `RangeError`. Run `npm test -- tests/domain/catalog/money.test.ts`; expect module not found. [Price Display; D1]
- [x] 1.2 GREEN: create `src/domain/catalog/money.ts` with the branded `Centavos` type and `centavos()`. Same command passes.
- [x] 1.3 RED, check **A1**: in `tests/domain/catalog/money.test.ts`, assert `formatArs` of 1250050 is "$", U+00A0, "12.500,50", plus a whole amount showing ",00"; stub `formatArs` in `src/domain/catalog/money.ts`. Expect assertion failure. [Price Display; D8]
- [x] 1.4 GREEN: implement `formatArs` in `src/domain/catalog/money.ts` with es-AR `Intl.NumberFormat`, whitespace replaced by U+00A0. If A1 is false, build the string from the integer in the domain.
- [x] 1.5 RED: create `tests/domain/catalog/product.test.ts` accepting a valid product through `createProduct`. Run `npm test -- tests/domain/catalog/product.test.ts`; expect module not found. [Catalog Organization; D1]
- [x] 1.6 GREEN: create `src/domain/catalog/product.ts` with the types from the design and a minimal `createProduct` that copies named fields.
- [x] 1.7 RED: in `tests/domain/catalog/product.test.ts`, add one case per violation: no variants, option-value count mismatch, repeated combination, repeated variant id, two variants without options, invalid price. Expect "to throw" assertions to fail. Add the extra-`stock`-not-copied case as a **guard**. [Catalog Organization, Price Display, Exact Stock]
- [x] 1.8 GREEN: enforce those invariants in `src/domain/catalog/product.ts`; REFACTOR the checks into small named functions.
- [x] 1.9 RED: create `tests/domain/catalog/listing.test.ts` for `productAvailability` (any available, none available). Run `npm test -- tests/domain/catalog/listing.test.ts`; expect module not found. [Definitions; Listing]
- [x] 1.10 GREEN: create `src/domain/catalog/listing.ts` with `productAvailability`.
- [x] 1.11 RED: in `tests/domain/catalog/listing.test.ts`, cover `listingPrice`: different prices (10.000/12.000), shared price (8.000), cheapest out of stock (9.000/11.000), none available; stub it in `src/domain/catalog/listing.ts`. Expect assertion failures. [Listing Price]
- [x] 1.12 GREEN then REFACTOR: implement `listingPrice` in `src/domain/catalog/listing.ts`.
- [x] 1.13 Update `src/domain/README.md` to name the catalog rules. [domain-isolation: Dedicated Business-Rule Directory]
- [x] 1.14 Gate: `npm run lint`, `npm run typecheck`, `npm test` exit 0 (lint boundary test is a **guard**). Check the line count. Commit, for example `feat(catalog): add product model and listing price rules`.

## Phase 2: Unit 1b - Port, Adapter, Contract, Sample Data

- [x] 2.1 RED: create `tests/contract/catalog-repository.contract.ts` with `describeCatalogRepository` (fixed seed including an empty category, `create` in `beforeAll`, fixed UUID variant ids) and runner `tests/adapters/in-memory/catalog.test.ts`. Cases: category order, product order, category filter, unknown category, category without products. Run `npm test -- tests/adapters/in-memory/catalog.test.ts`; expect module not found. [Source-Independent Behavior, Category Pages; D2, D3]
- [x] 2.2 GREEN: create `src/domain/catalog/record.ts`, `src/domain/catalog/repository.ts` and `src/adapters/in-memory/catalog.ts`, projecting through `createProduct` at creation; only what 2.1 needs.
- [x] 2.3 RED: in `tests/contract/catalog-repository.contract.ts`, add: draft and archived hidden in list and by slug, all variants inactive, inactive variant omitted. Expect assertion failures. [Visibility of Products and Variants]
- [x] 2.4 GREEN: implement `publishProduct` in `src/domain/catalog/record.ts` and use it in `src/adapters/in-memory/catalog.ts`.
- [x] 2.5 RED: in the same contract file, add: availability from stock, variant order, zero, one and two options. Add unknown slug and exact runtime object keys as **guards** if they already pass. Expect the availability assertion to fail. [Definitions, Exact Stock]
- [x] 2.6 GREEN then REFACTOR: derive availability from stock in `src/domain/catalog/record.ts`.
- [x] 2.7 RED: create `tests/adapters/in-memory/sample-catalog.test.ts` asserting exactly the three categories and slugs, a published product in each, two options, no options, differing prices, no available variant, a missing combination, an inactive cheapest variant, a draft, and stock 48271. Run `npm test -- tests/adapters/in-memory/sample-catalog.test.ts`; expect module not found. [Sample Data Coverage, Catalog Organization]
- [x] 2.8 GREEN: create `src/adapters/in-memory/sample-catalog.ts` with the seven products of the design table; review that no real brand or health or performance claim appears and each description says it is a sample. [Sample Data Notice and Content]
- [x] 2.9 Gate: `npm run lint`, `npm run typecheck`, `npm test` exit 0. Check the line count; if over 400, move 2.7-2.8 to unit 2a only if 2a stays within budget, otherwise commit them as their own unit. Commit, for example `feat(catalog): add repository port and in-memory adapter` and `feat(catalog): add fictional sample catalog`.

## Phase 3: Unit 2a - Listing

- [x] 3.1 RED, check **A4**: create `tests/app/product-grid.test.ts` rendering `ProductGrid` with an empty list via `renderToStaticMarkup` and `createElement`, expecting "No hay productos para mostrar". Run `npm test -- tests/app/product-grid.test.ts`; expect module not found. [Listing without products; D10]
- [x] 3.2 GREEN: create `src/app/_components/product-grid.tsx` and `src/app/_components/product-card.tsx` (name, image, price, "Desde", "Sin stock"; not a link yet). If A4 is false, move the empty message to `src/app/_components/empty-products.tsx` with no Next.js imports.
- [x] 3.3 RED: create `tests/e2e/listing.spec.ts`: title, published products in order, images with alt "Imagen de muestra de <product>", "Desde" and single prices (including the inactive-cheapest case), "Sin stock", notice, `lang` es-AR, draft absent, and a separate test that `Cache-Control` contains `no-store`. Run `npm run test:e2e -- tests/e2e/listing.spec.ts`; expect assertion failures from the missing page. [Product Listing, Listing Price, Notice]
- [x] 3.4 GREEN: create `src/composition/catalog.ts` **without** `connection()`, `src/app/(catalog)/layout.tsx` (header, notice), `src/app/(catalog)/productos/page.tsx`, and `public/placeholder-producto.svg`; set the title template and default in `src/app/layout.tsx`. All tests pass except `no-store`.
- [x] 3.5 RED then GREEN: run the 3.3 command and confirm only the `no-store` assertion fails; add `await connection()` to `src/composition/catalog.ts`; it passes. If the route is still static, use the `force-dynamic` segment option. [Current Catalog Data; D4, D5]
- [x] 3.6 REFACTOR: add the `@theme` tokens (palette reset, card radius) to `src/app/globals.css`, apply them in the layout and cards, 1/2/3 columns, 44 px controls, `focus-visible` outline. Tests stay green. [Accessible Browsing; D9]
- [x] 3.7 Check **A2**: `npm run build`, `npm run typecheck` and `npm run lint` resolve `server-only` without installation; then temporarily import `src/composition/catalog.ts` from a temporary client component, confirm the build fails, and remove the temporary code. If A2 is false, stop and ask the user before adding the package.
- [x] 3.8 Manual: the build route report shows the listing as dynamic, with no database or secret. [Pages are not frozen at build time]
- [x] 3.9 Visual check: screenshot the listing at 360 px and 1280 px into a temporary directory outside the repository; review layout, text contrast (4.5:1) and keyboard focus.
- [x] 3.10 Gate: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` exit 0. Check the line count. Commit, for example `feat(catalog): add product listing page`.

## Phase 4: Unit 2b - Categories, Home Entry, Not-Found

- [x] 4.1 RED: create `tests/e2e/categories.spec.ts`: direct category URL filters and is titled for its category, each product appears in one category only, draft absent, notice; unknown category and unknown path return 404 with title "Página no encontrada | MoveFit" and a catalog link; listing and categories link to all three and to the full listing, current one with `aria-current="page"`. Run `npm run test:e2e -- tests/e2e/categories.spec.ts`; expect assertion failures. [Category Pages, Not-Found, Navigation]
- [x] 4.2 GREEN, check **A5**: create `src/app/(catalog)/categorias/[slug]/page.tsx`, `src/app/_components/category-nav.tsx` and `src/app/not-found.tsx` (`title.absolute`); add the nav to `src/app/(catalog)/productos/page.tsx`. No `loading.tsx` or `<Suspense>`. If A5 is false, return empty metadata and call `notFound()` only in the page. [D6]
- [x] 4.3 Empty category with non-sample data: create `tests/app/empty-category.test.ts` using `createInMemoryCatalog` with a seed that has a category without published products; assert it is listed, returns no products, `ProductGrid` shows the empty message and `CategoryNav` keeps its links. **Guard** if it passes on first run. [Category with no published products]
- [x] 4.4 Manual: temporarily leave one category without published products in `src/adapters/in-memory/sample-catalog.ts`, confirm its built page returns 200 with the empty message and navigation, then restore it and confirm no diff remains. [Category with no published products]
- [x] 4.5 RED: rewrite `tests/e2e/home.spec.ts`: `lang` es-AR, title "MoveFit", one Spanish sentence, links to the listing and three categories, no prices, cart or notice, no scaffold text, new meta description; add a follow-links test to the listing and each category, and a no-horizontal-scroll test at 360 px for home, listing and category (**guard** if it passes). Run `npm run test:e2e -- tests/e2e/home.spec.ts`; expect assertion failures. [Home Page With Catalog Entry, Mobile Usability, Meaningful Initial Tests]
- [x] 4.6 GREEN then REFACTOR: update `src/app/page.tsx` (categories read through the port) and the description in `src/app/layout.tsx`.
- [x] 4.7 Manual: `npm run dev` serves the Spanish home page; the build route report shows home, listing and category routes as dynamic. [Development server; Current Catalog Data]
- [x] 4.8 Visual check: home, one category and the not-found page at 360 px and 1280 px, stored outside the repository; review layout, contrast and focus.
- [x] 4.9 Gate: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` exit 0. Check the line count. Commit, for example `feat(catalog): add category pages and not-found page` and `feat(home): link the home page to the catalog`.
  - Open: lint, typecheck, unit (88/88), build and `npm run test:e2e -- --workers=1` (28/28) pass, and both commits exist. Plain `npm run test:e2e` fails on this machine (parallel browser stall, see apply-progress).

## Phase 5: Unit 3a - Detail With Initial Variant

- [x] 5.1 RED: create `tests/domain/catalog/selection.test.ts`: first available, first active when none, unknown id falls back, valid id wins. Run `npm test -- tests/domain/catalog/selection.test.ts`; expect module not found. [Initial Variant Selection; D7]
- [x] 5.2 GREEN: create `src/domain/catalog/selection.ts` with `selectVariant`.
- [x] 5.3 RED: create `tests/e2e/product.spec.ts`: direct URL shows title, name, description, image alt, category link, listing link, notice, variant price without "Desde" and "Disponible" or "Sin stock" in `role="status"`; first-variant-out-of-stock and none-available products; inactive cheapest price absent; no selection control for a product without options; repeated or unknown "variante" shows the initial variant; card opens its detail; the category link returns to the category. Run `npm run test:e2e -- tests/e2e/product.spec.ts`; expect assertion failures. [Product Detail, Initial Variant Selection, Navigation]
- [x] 5.4 **Guards** in `tests/e2e/product.spec.ts` (may pass on first run): unknown and draft slugs give the same 404 page; 48271 absent from the response; no horizontal scroll at 360 px. [Not-Found, Exact Stock, Mobile Usability]
- [x] 5.5 GREEN, check **A5**: create `src/app/(catalog)/productos/[slug]/page.tsx` (React `cache` loader calling `notFound()`, `generateMetadata`; pass only a single-string "variante") and `src/app/_components/product-detail.tsx`; make `src/app/_components/product-card.tsx` a link. No `loading.tsx` or `<Suspense>`. Apply the 4.2 fallback if A5 is false. [D6, D9]
- [x] 5.6 REFACTOR: tidy the page and component with tokens; tests stay green. Confirm the detail route is dynamic in the build report.
- [x] 5.7 Visual check: two detail pages (available, out of stock) at 360 px and 1280 px, stored outside the repository; review layout, contrast and focus on links.
- [x] 5.8 Gate: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` exit 0. Check the line count. Commit, for example `feat(catalog): add product detail page`.

## Phase 6: Unit 3b - Variant Selection and Docs

- [ ] 6.1 RED: in `tests/domain/catalog/selection.test.ts`, cover `optionGroups`: names and active values only, selected flag, every first value selectable, second value kept even without stock, missing combination not selectable, "S / Azul" to "M" gives "M / Negro", no options gives no groups; stub it in `src/domain/catalog/selection.ts`. Expect assertion failures. [Variant Selection, Nonexistent Option Combinations; D7]
- [ ] 6.2 GREEN then REFACTOR: implement `optionGroups` in `src/domain/catalog/selection.ts`.
- [ ] 6.3 RED, check **A3**: in `tests/e2e/product.spec.ts`, add: selecting updates price and status; out-of-stock variant selectable; missing combination not selectable and "S" stays selectable; "S / Azul" to "M / Negro"; groups named, `aria-current`, `aria-disabled`; keyboard-only selection keeps visible focus on the chosen link; tag the status node before selecting and find the same node after; Back returns to the listing; values selectable on the all-out-of-stock product; no control without options. Run `npm run test:e2e -- tests/e2e/product.spec.ts`; expect assertion failures. [Variant Selection, Accessible Browsing]
- [ ] 6.4 GREEN: create `src/app/_components/option-selector.tsx` (links with replace, no scroll, no prefetch; disabled span; state shown by border and decoration) and use it in `src/app/_components/product-detail.tsx`. If A3 is false, replace it with the single client radio-group component of Decision 7, fed preformatted prices and the same domain rules. [D7]
- [ ] 6.5 Add to `tests/e2e/product.spec.ts`: selection with JavaScript disabled, 48271 absent from the client-navigation response, and a 360 px touch flow from home to a selected variant with no horizontal scroll and controls at least 24 by 24 px. **Guards** where they pass on first run. With the A3 fallback, the no-JavaScript case no longer applies; report it. [Exact Stock, Mobile Usability]
- [ ] 6.6 Visual check: selected, not-selectable and out-of-stock states at 360 px and 1280 px, stored outside the repository; review layout, contrast, non-color cues and focus.
- [ ] 6.7 Manual: inspect the accessibility tree for group names, value states, image alternative and the status region. [Screen reader information]
- [ ] 6.8 Update `README.md` (structure, catalog, sample-data state) and the context in `openspec/config.yaml`.
- [ ] 6.9 Gate: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` exit 0 without Docker; confirm no cart or order logic in `src/domain/` (read-only). Check the line count. Commit, for example `feat(catalog): add variant selection` and `docs: describe the public catalog`.

## Scenario Trace

| Spec scenario | Tasks |
|---------------|-------|
| Product appears in one category only | 4.1 |
| Unpublished product is hidden | 2.3, 3.3, 4.1 |
| Product with only inactive variants | 2.3 (404 path: 5.4, 5.5) |
| Inactive variant is ignored | 2.3, 3.3, 5.3, 6.1 |
| Visitor opens the listing | 3.3, 5.3 (entry leads to detail) |
| Listing without products | 3.1 (see gaps) |
| Open a shared category URL | 4.1 |
| Category with no published products | 2.1, 4.3, 4.4 |
| Argentine formatting | 1.3, 1.4 |
| Invalid price | 1.1, 1.7 |
| Different prices; shared price; cheapest out of stock | 1.11, 3.3 |
| Every variant out of stock (listing) | 1.11, 3.3 |
| Open a shared product URL | 5.3 |
| Every variant out of stock (detail) | 5.3, 6.3 |
| Product with a single default variant | 5.3, 6.3 |
| Selection updates price and availability | 6.3 |
| Selecting an out-of-stock variant | 6.3 |
| First variant out of stock; no variant available | 5.1, 5.3 |
| Missing combination cannot be selected | 6.1, 6.3 |
| Selection adjusts to an existing combination | 6.1, 6.3 |
| Inspecting what the browser receives | 5.4, 6.5 |
| Unknown product or category | 4.1, 5.4 |
| Unpublished product by direct URL | 5.4 |
| From the home page to a product | 4.5, 5.3, 6.5 |
| Returning from a product | 5.3 |
| Notice on catalog pages | 3.3, 4.1, 5.3 |
| Behaviors can be demonstrated | 2.7 |
| Keyboard-only variant selection | 6.3 |
| Screen reader information | 6.3, 6.7 |
| Browsing on a narrow screen | 4.5, 5.4, 6.5 |
| Pages are not frozen at build time | 3.5, 3.8, 4.7, 5.6 |
| Verifying a data source | 2.1-2.6 |
| Visitor opens the home page; no premature or default content | 4.5, 4.6, 4.8 |
| All checks pass | 3.10, 4.9, 5.8, 6.9 |
| Development server serves the application | 4.7 |
| A failure is reported | Every RED task (non-zero exit) |
| Unit tests verify real behavior | 1.14 |
| End-to-end test verifies the home page | 4.5 |
| Directory is identifiable and holds only delivered rules | 1.13, 6.9 |

### Coverage Gaps

- **Empty states at page level:** the samples cover every category and tests cannot import the composition module, so no automated test proves that an empty listing or category page responds 200. Automated coverage stops at the adapter and components (2.1, 3.1, 4.3); 4.4 checks the category page manually. The empty listing page has no page-level check.
- **Only-inactive product by URL:** no sample has this case. The contract proves the adapter returns `null`; the 404 page path is proven with draft and unknown slugs.
