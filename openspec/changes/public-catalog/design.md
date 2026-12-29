# Design: Public Catalog

## Technical Approach

Pages are async Server Components that read a `CatalogRepository` port and pass plain data to synchronous presentational components. Domain code owns validation, publication, price and selection rules. An in-memory adapter supplies fictional data behind one server-only composition module.

Variant selection lives in the URL (`?variante=<id>`) and every option is a link, so **this change adds no client component**. Prices are formatted only on the server, and there is no hydration mismatch to manage.

The proposal's three slices are kept as behavior units, but they do not fit in three 400-line reviews. The design splits them into [six pull requests](#delivery).

**Evidence.** *Docs* means the documentation bundled with the installed Next.js 16.5.3 (`node_modules/next/dist/docs/app/`). *Source* means installed package code. No web access or execution was available, so items tagged **[A#]** are [assumptions to verify](#assumptions-to-verify) in apply.

## Architecture Decisions

### Decision 1: Validate once in a factory; keep types simple

**Choice**: Types bound the shape (at most two options, at least one variant). `createProduct` checks what types cannot express cheaply, and both adapters build products through it.

| Invariant | Enforced by |
|---|---|
| Zero, one or two options | `OptionValues` tuple union |
| At least one variant | Non-empty tuple, plus a factory check |
| Whole, non-negative centavos within the safe integer range | `centavos()`, returning a branded number |
| Each variant has one value per option | `createProduct` |
| No repeated combination or variant id; no options means one variant | `createProduct` (`[]` can occur only once) |
| No stock in public data | The type has no such field, and the factory copies named fields instead of spreading |

Violations throw. The in-memory adapter projects its data when it is created, so bad sample data fails immediately and is never shown.

`status`, `stock` and `isActive` belong to a separate `ProductRecord`. `publishProduct(record, category)` turns it into a public `Product`, or `null` when it is not published or has no active variant.

**Alternatives considered**: generics that tie variant values to option names (hard to read, and still cannot check uniqueness); classes (not plain data for props); a schema library (new dependency, and the domain rule forbids it).

### Decision 2: A small port that returns full public products

**Choice**: Three async methods, shown under [Interfaces](#interfaces--contracts).

- Results contain only published products and active variants.
- Array order is display order, and it is part of the contract.
- An unknown category slug returns `[]`. The category page detects unknown categories from `listCategories()`, which it needs anyway for navigation.
- An unknown or hidden product returns `null`, with no way to tell which.
- Infrastructure failures reject. They never become `null` or `[]`.

**Alternatives considered**: a separate listing summary (each adapter would reimplement the listing price rule); returning drafts with a status (every caller would have to filter).

**How the Supabase adapter will satisfy it**: select named columns only, never `*`; read a generated `in_stock` column and map it to `Availability`; let RLS and the query exclude hidden rows; drop products without active variants; order by an explicit `position`; pass rows through `createProduct`. This adds `products.position` to the schema sketched in the exploration.

### Decision 3: The contract suite is a function that takes an adapter factory

**Choice**: `tests/contract/catalog-repository.contract.ts` exports:

```ts
export function describeCatalogRepository(
  name: string,
  create: (seed: CatalogSeed) => Promise<CatalogRepository>,
): void;
```

It calls `create` once in `beforeAll` with its own fixed seed, and all tests are read-only. The in-memory runner passes `async (seed) => createInMemoryCatalog(seed)`. A database runner would insert the seed and return its adapter. The file name does not match `*.test.ts`, so Vitest runs it only through a runner.

`CatalogSeed` holds categories and product records in display order; a database runner writes the array index as `position`. Contract variant ids are fixed UUID strings, so they also fit a `uuid` column.

Contract cases: category order; product order; category filter; unknown category; category without products; draft and archived products hidden in the list and by slug; all variants inactive; inactive variant omitted; availability from stock; variant order; zero, one and two options; unknown slug; and exact object keys at runtime, so an extra `stock` property fails.

**Alternatives considered**: testing the in-memory adapter directly and copying the tests later (drift).

### Decision 4: One composition module, guarded by `server-only`

**Choice**: `src/composition/catalog.ts` is the only module that imports an adapter.

```ts
import "server-only";
import { connection } from "next/server";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogRepository } from "@/domain/catalog/repository";

const repository = createInMemoryCatalog(sampleCatalog);

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Prices and stock must never be frozen at build time.
  return repository;
}
```

**No package is needed.** Next.js handles `server-only` internally, ignores the npm package's contents and calls installation optional (*docs*: `getting-started/server-and-client-components.md`). Vitest has no such handling and the package is not at the top level of `node_modules`, so **tests must not import the composition module**. They import the adapter and domain directly; Playwright covers the wiring.

**Alternatives considered**: installing `server-only` (its default export throws outside a server bundle, so Vitest would still need an alias); a Vitest alias to an empty file (only useful if a composition test becomes necessary); choosing the adapter by environment variable (there is only one adapter).

### Decision 5: `connection()` in composition makes routes dynamic

**Choice**: Every catalog read awaits `connection()`, which stops prerendering (*docs*: `api-reference/functions/connection.md`, which shows this same data-access pattern).

**Rationale**: A new page cannot forget it. It also survives a later move to Cache Components, which removes the `dynamic` segment option (*docs*: `route-segment-config/index.md`).

**Alternatives considered**: `export const dynamic = "force-dynamic"` per page (easy to omit). It remains the fallback if a route is reported as static.

### Decision 6: Routes, not-found and metadata

| URL | File | Title |
|---|---|---|
| `/` | `src/app/page.tsx` | `MoveFit` |
| `/productos` | `src/app/(catalog)/productos/page.tsx` | `Productos \| MoveFit` |
| `/categorias/[slug]` | `src/app/(catalog)/categorias/[slug]/page.tsx` | `<category> \| MoveFit` |
| `/productos/[slug]` | `src/app/(catalog)/productos/[slug]/page.tsx` | `<product> \| MoveFit` |
| Unknown | `src/app/not-found.tsx` | `Página no encontrada \| MoveFit` |

- **Slugs** are `suplementos`, `indumentaria` and `accesorios`. Categories have their own prefix, so a product slug can never collide with one.
- **Route group** `(catalog)` does not appear in the URL. Its layout holds the header and sample-data notice, so every catalog page gets both. The home page shows neither products nor the notice.
- **Home** has the store name, one neutral sentence, a link to `/productos` and links to the three categories. It reads category names through the port, so it is dynamic too.
- **Params** are promises. Pages use the generated `PageProps<"/productos/[slug]">` helper and await them.
- **HTTP 404**: call `notFound()` in the page before anything streams. Without Cache Components, streaming starts when a `loading.js` or `<Suspense>` fallback renders, and the status is then fixed at 200 (*docs*: `file-conventions/loading.md`, "Status codes"). **Do not add `loading.tsx` or `<Suspense>` above these checks.**
- **Shared loader**: the detail page wraps its lookup in React `cache`, so `generateMetadata` and the page share one read. The loader calls `notFound()` on `null`, giving unknown and unpublished products the same path.
- **Titles** use a root `title.template`. The root not-found page uses `title.absolute`, because a template does not apply in the segment that defines it.
- **Canonical URLs** wait for a production domain.

### Decision 7: Select variants through the URL, using links

| Criterion | Client component with state | Search param and links (chosen) |
|---|---|---|
| Shareable selection | No, unless synced to the URL | Yes |
| Without JavaScript | Shows only the initial variant | Fully works |
| Testing | Needs jsdom or a browser | Pure rules in Vitest, behavior in Playwright |
| Accessibility | Native radios, the ideal semantics | Links with `aria-current`; focus must survive navigation **[A3]** |
| Speed | Instant | One server request per choice |
| Data sent to the browser | All variants as props | Rendered result only |

**Rationale**: This is less code, works everywhere and gives the cart a stable variant id. The request per choice is acceptable for a small catalog.

**Rules** (pure, in the domain):

1. A `variante` that is missing, unknown or repeated selects the first available variant, or the first active one if none is available. It is never a 404.
2. Every first-option value is selectable. It keeps the second value if that combination exists, even without stock. Otherwise it selects the first available variant with the new first value, or the first active one.
3. A second-option value is selectable only if it combines with the selected first value.

**Markup**

- Each option is a `role="group"` labelled by its name.
- Selectable values are `<Link replace scroll={false} prefetch={false}>`. The selected one has `aria-current="true"`.
- `replace` makes Back return to the listing instead of replaying choices. `prefetch={false}` avoids a request for every visible option.
- A value that cannot be selected is `<span role="link" aria-disabled="true">`, without `href`.
- Selected and disabled states differ by border style and text decoration, not color alone.
- Price and availability sit in one `role="status"` element that stays mounted, so changes are announced **[A3]**.

**Fallback if [A3] fails**: one `"use client"` radio-group component that receives public variants with preformatted prices and uses the same domain rules.

### Decision 8: ARS formatting in the domain, on the server

**Choice**: `formatArs` uses `Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" })`, always with two decimals as the spec requires, and replaces any whitespace with U+00A0. Example: `$ 12.500,50`, with a non-breaking space after the sign **[A1]**.

**Rationale**: `Intl` is part of the language, not a framework, and the later order message needs the same format. Normalizing the space protects tests from ICU differences and keeps the sign beside the number. Formatting only on the server avoids server and browser differences entirely.

**Alternatives considered**: hiding `,00` (contradicts the spec); hand-written formatting (kept as the fallback for A1).

### Decision 9: Presentational components and replaceable tokens

**Choice**: Pages are the containers: they load data, handle 404 and call domain rules. Components in `src/app/_components/` are synchronous, receive props and never import composition or adapters.

| Component | Responsibility |
|---|---|
| `CategoryNav` | All products and three categories; `aria-current="page"` on the current one |
| `ProductGrid` | Responsive list, or the Spanish empty message |
| `ProductCard` | Image, name, listing price, "Sin stock"; links to the detail page |
| `ProductDetail` | Image, name, description, category link, status region |
| `OptionSelector` | Option groups from Decision 7 |

**Styling**

- All tokens live in one `@theme` block in `globals.css`: `surface`, `surface-muted`, `ink`, `ink-muted`, `line`, `accent`, `accent-ink`, `notice`, and one card radius.
- The block starts with `--color-*: initial`, which removes Tailwind's default palette (*source*: supported by the installed 4.3.5). A stray `bg-blue-500` then has no effect, and branding changes one file.
- Direction: warm off-white surface, near-black ink, one deep green accent, system font, clear type scale and generous spacing. Text pairs must reach 4.5:1 contrast.
- Mobile first: one column at 360 px, two from `sm`, three from `lg`. Controls are at least 44 px high. Focus uses a visible `focus-visible` outline.
- Light theme only.

**Image**: `public/placeholder-producto.svg`, a neutral original shape, through `next/image`, which serves `.svg` sources unoptimized without configuration (*docs*: `components/image.md`). Alternative text: `Imagen de muestra de <product>`.

**Notice**: "Catálogo de muestra: los productos y precios son ejemplos."

**Alternatives considered**: a component library (dependency and imposed look); one token file per component (scattered branding).

### Decision 10: No component-test dependency

**Choice**: Vitest covers rules and data; Playwright covers pages. The one state that sample data cannot show is the empty list. `ProductGrid` is synchronous, so a Vitest test renders it with `renderToStaticMarkup` from the installed `react-dom` **[A4]**.

**Rationale**: Testing Library and jsdom would add packages to test markup with no client state. Next.js also recommends end-to-end tests for async Server Components (*docs*: `guides/testing/vitest.md`). Reconsider this when the cart adds client state.

## Data Flow

```text
Browser -> page (async, container) -> getCatalog() -> connection()
                |                          |
                |                          +-> CatalogRepository <- in-memory adapter
                |                                                      ^
                |                              publishProduct <- ProductRecord (stock, status)
                v
        domain rules (listing price, selection)
                v
        presentational components -> HTML (availability only, never stock)
```

## Interfaces / Contracts

```ts
// src/domain/catalog/money.ts
declare const centavosBrand: unique symbol;
export type Centavos = number & { readonly [centavosBrand]: true };
export function centavos(value: number): Centavos; // throws RangeError
export function formatArs(amount: Centavos): string;

// src/domain/catalog/product.ts
export type Availability = "available" | "out-of-stock";
export type OptionValues =
  | readonly []
  | readonly [string]
  | readonly [string, string];
export interface Category { readonly slug: string; readonly name: string }
export interface Variant {
  readonly id: string; // opaque and stable
  readonly optionValues: OptionValues;
  readonly price: Centavos;
  readonly availability: Availability;
}
export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly category: Category;
  readonly optionNames: OptionValues;
  readonly variants: readonly [Variant, ...Variant[]];
}
export function createProduct(input: ProductInput): Product; // raw prices; throws

// src/domain/catalog/listing.ts
export function productAvailability(product: Product): Availability;
export function listingPrice(product: Product): { amount: Centavos; from: boolean };

// src/domain/catalog/selection.ts
export interface OptionChoice {
  readonly value: string;
  readonly selected: boolean;
  readonly target: Variant | null; // null: not selectable
}
export interface OptionGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}
export function selectVariant(product: Product, variantId?: string): Variant;
export function optionGroups(product: Product, selected: Variant): readonly OptionGroup[];

// src/domain/catalog/record.ts (internal facts; never passed to a component)
export type ProductStatus = "draft" | "published" | "archived";
export interface VariantRecord {
  readonly id: string;
  readonly optionValues: OptionValues;
  readonly priceCentavos: number;
  readonly stock: number;
  readonly isActive: boolean;
}
export interface ProductRecord {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly categorySlug: string;
  readonly status: ProductStatus;
  readonly optionNames: OptionValues;
  readonly variants: readonly VariantRecord[];
}
export interface CatalogSeed {
  readonly categories: readonly Category[];
  readonly products: readonly ProductRecord[];
}
export function publishProduct(record: ProductRecord, category: Category): Product | null;

// src/domain/catalog/repository.ts
export interface CatalogRepository {
  listCategories(): Promise<readonly Category[]>;
  listProducts(filter?: { readonly categorySlug?: string }): Promise<readonly Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
}
```

`listingPrice` considers available variants, or all variants when none is available. `from` is true when their prices differ.

### Untrusted input

| Input | Handling |
|---|---|
| `[slug]` | Exact lookup; no match gives 404 |
| `variante` | Used only if it is a single string matching an active variant; otherwise the initial variant |
| Rendered text | React escaping; no raw HTML |

## Sample Data

Names are generic and descriptions say the item is a sample. No brands and no health or performance claims.

| Product | Category | Options | Covers |
|---|---|---|---|
| Proteína en polvo de muestra | Suplementos | Sabor, Peso | Two options, different prices, one variant out of stock, distinctive stock `48271` |
| Barra de cereal de muestra | Suplementos | Sabor | One option, one price |
| Remera de muestra | Indumentaria | Talle, Color | Missing `M / Azul`; inactive cheapest variant |
| Calza de muestra | Indumentaria | Talle | No available variant |
| Botella de muestra | Accesorios | None | Single default variant |
| Banda elástica de muestra | Accesorios | Largo | First variant out of stock |
| Mochila de muestra | Accesorios | None | Draft: hidden, 404 by URL |

## File Changes

| File | Action | PR | Description |
|---|---|---|---|
| `src/domain/catalog/{money,product,listing}.ts` | Create | 1a | Types, factory, format, listing rules |
| `src/domain/README.md` | Modify | 1a | Mention catalog rules |
| `tests/domain/catalog/{money,product,listing}.test.ts` | Create | 1a | Rule tests |
| `src/domain/catalog/{record,repository}.ts` | Create | 1b | Records, publication, port |
| `src/adapters/in-memory/{catalog,sample-catalog}.ts` | Create | 1b | Adapter and sample data |
| `tests/contract/catalog-repository.contract.ts` | Create | 1b | Reusable suite and seed |
| `tests/adapters/in-memory/{catalog,sample-catalog}.test.ts` | Create | 1b | Contract runner; sample coverage |
| `src/composition/catalog.ts` | Create | 2a | Decision 4 |
| `src/app/(catalog)/layout.tsx`, `src/app/(catalog)/productos/page.tsx` | Create | 2a | Header, notice, listing |
| `src/app/_components/{product-grid,product-card}.tsx` | Create | 2a | Listing UI |
| `src/app/globals.css`, `src/app/layout.tsx` | Modify | 2a | Tokens; title template |
| `public/placeholder-producto.svg` | Create | 2a | Placeholder |
| `tests/app/product-grid.test.ts`, `tests/e2e/listing.spec.ts` | Create | 2a | Empty state; listing |
| `src/app/(catalog)/categorias/[slug]/page.tsx` | Create | 2b | Category page |
| `src/app/_components/category-nav.tsx`, `src/app/not-found.tsx` | Create | 2b | Navigation; 404 |
| `src/app/(catalog)/productos/page.tsx` | Modify | 2b | Add category navigation |
| `src/app/page.tsx`, `src/app/layout.tsx`, `tests/e2e/home.spec.ts` | Modify | 2b | Catalog entry replaces the placeholder |
| `tests/e2e/categories.spec.ts` | Create | 2b | Categories, 404, navigation |
| `src/domain/catalog/selection.ts`, `tests/domain/catalog/selection.test.ts` | Create | 3a | `selectVariant`; 3b adds `optionGroups` |
| `src/app/(catalog)/productos/[slug]/page.tsx`, `src/app/_components/product-detail.tsx` | Create | 3a | Detail page |
| `src/app/_components/product-card.tsx` | Modify | 3a | Card becomes a link |
| `tests/e2e/product.spec.ts` | Create | 3a | Detail; 3b adds selection |
| `src/app/_components/option-selector.tsx` | Create | 3b | Selection UI |
| `README.md`, `openspec/config.yaml` | Modify | 3b | Structure and current state |

No file is deleted. No dependency, environment variable or configuration changes.

## Testing Strategy

| Layer | Proves |
|---|---|
| Vitest, domain | Money, formatting, invariants, listing price, selection rules |
| Vitest, contract | Filtering, order, publication, no stock key |
| Vitest, markup | Empty message |
| Playwright | Routes, titles, HTTP status, links, selection, focus, notice, 360 px width, no stock in the response |
| Existing lint test | Domain boundary; unchanged |
| Manual | Build route report marks catalog routes as dynamic; importing composition from a temporary client component fails the build |

### RED/GREEN cycles

Each row is one or more cycles. RED must be a failed assertion, or a missing module for the first test of a unit. A build, port or browser failure does not count.

| PR | Behaviors, in order |
|---|---|
| 1a | Reject invalid centavos; format 1250050; accept a valid product; reject each invariant violation; availability; listing price (same, different, cheapest out of stock, none available) |
| 1b | Contract cases from Decision 3; sample data coverage |
| 2a | Empty message; `/productos` lists published products in order; prices with "Desde"; "Sin stock"; notice; draft absent; `Cache-Control` contains `no-store` |
| 2b | Category page filters and has its title; unknown category returns 404 in Spanish; navigation; home links replace the placeholder; no horizontal scroll at 360 px |
| 3a | Initial variant rule; detail content; card link; unknown and draft products return the same 404; `48271` absent from the HTML response |
| 3b | `optionGroups` rules; selection updates price and status; missing combination not selectable; adjustment from `S / Azul` to `M / Negro`; keyboard and focus; selection works with JavaScript disabled; stock absent from the client-navigation response |

Dynamic pages send `private, no-cache, no-store` (*docs*: `guides/self-hosting.md`), so the 2a header assertion automates the "not frozen" requirement. Confirm that it fails before `connection()` is added.

Tests that pass on first run, such as the lint boundary, are regression guards. Do not claim RED for them.

## Threat Matrix

Page routing changes, but no shell, subprocess, VCS or file-classification code does. Every row is N/A and needs no task.

| Boundary | Applicability |
|---|---|
| Documentation-like paths | N/A: nothing classifies or executes files |
| Git repository selection | N/A: no code invokes Git |
| Commit state | N/A: commits are manual steps |
| Push state | N/A: no push is authorized or automated |
| PR commands | N/A: no PR automation |

URL input is covered under [Untrusted input](#untrusted-input).

## Delivery

Stacked in this order. Estimates are authored lines, including tests.

| PR | Content | Estimate | Visible result |
|---|---|---|---|
| 1a | Model and listing rules | 285 | None |
| 1b | Port, adapter, contract, sample data | 360 | None |
| 2a | Listing | 285 | `/productos` |
| 2b | Categories, home entry, not-found | 265 | Browsing by category |
| 3a | Detail with initial variant | 230 | Product pages |
| 3b | Variant selection | 215 | Complete catalog |

The total is about 1,640 lines; three slices would average about 550. PR 1b carries the most risk. If it passes 400, move the sample data to 2a only if 2a stays within budget; otherwise give it its own PR.

Until 3a, cards are not links, so no visitor meets a broken page. Until 3b, the detail page shows only the initial variant.

## Migration / Rollout

No data migration, feature flag or deployment. Revert pull requests in reverse order. Reverting 2b restores the placeholder home page and its test together.

## Assumptions to Verify

| ID | Assumption | Check in apply | If false |
|---|---|---|---|
| A1 | Node's `es-AR` output is sign, space, `12.500,50` | First `formatArs` test | Build the string from the integer in the domain |
| A2 | `server-only` resolves in `next build`, typecheck and lint without installation | First 2a build, plus the manual client-import check | Ask before adding the package |
| A3 | Changing only the search param keeps focus on the chosen link and the status element mounted | 3b focus test; tag the status node before selecting and find the same node afterwards | Client component from Decision 7 |
| A4 | Vitest compiles `.tsx` imports with the current configuration and renders `ProductGrid` | First 2a test | Move the empty message to a component with no Next.js imports |
| A5 | `notFound()` returns HTTP 404 with the root metadata, also when `generateMetadata` calls it | 2b and 3a status and title tests | Return empty metadata there and call `notFound()` only in the page |

## Open Questions

None blocks the tasks phase.

- [ ] Real product data: confirms or changes the two-option limit before the database schema is written.
- [ ] Brand assets: replace the tokens when they are available.
