# Design: Catalog Persistence

## Technical Approach

A Supabase adapter implements the existing `CatalogRepository` port with the publishable key. Postgres decides what is public: column grants hide stock, and row-level security (RLS) hides everything unpublished. The adapter still builds products through `createProduct`.

One TypeScript writer stores fictional, test and demo data over a direct local Postgres connection, in one transaction. Every stored row says where it came from (`origin`), which drives the notice, demo removal and the guard that stops tests from erasing a loaded demo.

Everything here is for local use. Hosting is the last roadmap stage (7), so hosted concerns appear only as [notes](#notes-for-later-stages).

**Evidence.** *Docs* means `node_modules/next/dist/docs/app/` for the installed Next.js 16.5.3. *Source* means installed package code. *Explore* means the sources listed in `explore.md`. Nothing was executed and no web access was available. Supabase, PostgREST, Storage and Postgres behavior tagged **[V#]** must be [verified in apply](#checks-to-run-in-apply).

### Decisions at a glance

| # | Question | Answer |
|---|---|---|
| 1 | Schema | Five tables in the end; options and values are `text[]`; variant ids are `uuid` |
| 2 | Hidden stock and drafts | Column grants to `anon` only, RLS, one private helper function |
| 3 | Drafts | Only a name is required; a check and a deferred trigger guard publication |
| 4 | Subcategories | `/categorias/<category>/<subcategory>`; wrong parent is 404 |
| 5 | Images | Private bucket, served by the app at `/imagenes/...` |
| 6 | Notice | Derived from visible demo rows through the port |
| 7 | Test isolation | One database; tests refuse to run over demo or hand-entered data |
| 8 | Demo | JSON file in `/demo/`; a load replaces the previous demo and the fictional data |
| 9 | Failure | 500 with a Spanish page; never 404, never sample data |
| 10 | Tests | One contract suite, two adapters; `npm run test:db` needs Docker |
| 11 | Stage 4 | Adds a role check, grants and policies; no table changes |

## Architecture Decisions

### Decision 1: Schema

**Choice**: small tables, with rules expressed as constraints. Slice numbers show when each part arrives.

| Table | Columns | Slice |
|---|---|---|
| `categories` | `id uuid`, `slug`, `name`, `position`, `origin` | 1 |
| | `parent_id`, `parent_is_top`, `is_top` | 4 |
| `products` | `id uuid`, `slug` null, `name`, `description` default `''`, `category_id` null, `status`, `option_names text[]`, `position`, `origin` | 1 |
| | `brand_id` null | 3 |
| | `subcategory_id` null, `category_is_top` | 4 |
| `variants` | `id uuid`, `product_id`, `option_values text[]`, `price_centavos numeric`, `stock numeric`, `in_stock` generated, `is_active`, `position` | 1 |
| `brands` | `id uuid`, `name`, `origin` | 3 |
| `product_images` | `id uuid`, `product_id`, `path`, `alt` null, `position` | 5 |

Constraints:

| Rule | Enforcement |
|---|---|
| Status is draft, published or archived | `check` on `text` |
| Origin is `store`, `sample` or `demo`; default `store` | `check` on `text` |
| Whole, non-negative price within JavaScript's safe range | `numeric not null check (price_centavos = trunc(price_centavos) and price_centavos between 0 and 9007199254740991)` |
| Whole, non-negative stock | `numeric not null default 0 check (stock = trunc(stock) and stock between 0 and 1000000)` |
| Availability | `in_stock boolean generated always as (stock > 0) stored` |
| Zero to two options, one-dimensional, no null or empty text | `check` on each array |
| Active variants do not repeat a combination; no options means one active variant | Partial unique index on `(product_id, option_values) where is_active` |
| Slug format, when present | `check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` |
| Product slug is unique | `unique`; several drafts may have none |
| Brand name is unique, ignoring case | Unique index on `lower(name)` |

**Why `numeric`**: writing `100.5` to an integer column rounds it before any check runs, so the fraction would be stored as a different value. An unconstrained `numeric` keeps the fraction and the check rejects it. The upper bounds also reject `NaN` and infinity.

**Effect on readers**: the API returns `numeric` as a JSON number **[V1]**, so the adapter's row type stays `price_centavos: number` and `centavos()` validates it again. The local `postgres` client returns `numeric` as text, so tools and tests convert it before comparing.

**Positions** are plain integers and need not be unique, so reordering never fights a constraint. Reads order by `position, id`, which is always deterministic.

**Variant ids** come from `gen_random_uuid()`, or from the loader. The sample catalog uses readable text ids today, so slice 2 replaces them with fixed UUIDs in the sample data and in the e2e tests. Variants are deactivated, not deleted. Deleting a product cascades to its variants and image rows; only the local tools do that.

**The three top categories** are inserted by the base migration, so every database has them, with origin `store`. The writer inserts any that are missing, with the names and positions in the sample catalog, and leaves existing ones unchanged. A database test checks that the migration and the sample catalog agree. Nothing except a test run deletes a top category.

**Alternatives considered**

- Normalized option and value tables: more joins and policies, with no benefit until images depend on a color.
- Postgres enums: adding a value needs a migration.
- Text variant ids, to avoid touching the e2e tests: the panel would have to invent them.
- Unique positions: swapping two products would need a deferred constraint.

### Decision 2: Grants and row-level security

**Choice**: revoke everything, then grant named columns to `anon`. `authenticated` and `service_role` get nothing on catalog tables in this change.

```sql
create schema private;
revoke all on schema private from public;
grant usage on schema private to anon;

-- The only definition of "visitors may see this product".
create function private.is_visible(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.products p
    where p.id = target and p.status = 'published'
      and exists (select 1 from public.variants v
                  where v.product_id = p.id and v.is_active)
  )
$$;
revoke all on function private.is_visible(uuid) from public;
grant execute on function private.is_visible(uuid) to anon;

revoke all on public.categories, public.products, public.variants
  from public, anon, authenticated, service_role;
alter table public.categories enable row level security;
alter table public.products  enable row level security;
alter table public.variants  enable row level security;

grant select (id, slug, name, position) on public.categories to anon;
grant select (id, slug, name, description, category_id, option_names, position, origin)
  on public.products to anon;
grant select (id, product_id, option_values, price_centavos, in_stock, position)
  on public.variants to anon;

create policy "visitors read categories" on public.categories
  for select to anon using (true);
create policy "visitors read visible products" on public.products
  for select to anon using (private.is_visible(id));
create policy "visitors read active variants" on public.variants
  for select to anon using (is_active and private.is_visible(product_id));
```

Later slices follow the same pattern:

| Slice | Grant to `anon` | Policy |
|---|---|---|
| 3 | `brands (id, name)`, `products (brand_id)` | A brand is visible if a visible product uses it |
| 4 | `categories (parent_id, is_top)`, `products (subcategory_id, category_is_top)` | Unchanged |
| 5 | `product_images (id, product_id, path, alt, position)` | `private.is_visible(product_id)` |

**No recursion**: policies never query each other's tables directly. The helper is owned by the migration role, which owns the tables, so RLS does not apply inside it **[V2]**. The brand policy reads `products`, whose policy only calls the helper.

**Exposure of the helper**: `private` is not among the API's exposed schemas, so it cannot be called as an RPC **[V2]**. It has an empty `search_path`, uses qualified names, and returns only a boolean about an id the caller already knows.

**Stock** has no grant, so selecting, filtering and sorting on it are all denied. `select=*` is denied too, so the adapter names its columns. If Postgres requires a column grant for `is_active` because the policy mentions it **[V2]**, grant it: visitors only ever see rows where it is true.

**Storage** (slice 5): the bucket `product-images` is private, limited to 5 MB and to JPEG, PNG and WebP. SVG is excluded.

```sql
create policy "visitors read images of visible products" on storage.objects
  for select to anon using (
    bucket_id = 'product-images' and exists (
      select 1 from public.product_images i where i.path = storage.objects.name
    )
  );
```

The subquery runs under the visitor's own RLS, so a draft's image matches nothing. There are no insert, update or delete policies.

**Structural guard**: a database test reads the system catalogs. It fails if any `public` table lacks RLS, or if the privileges of `anon` differ from an explicit list. A forgotten revoke in a later migration is caught there.

**Alternatives considered**

- Definer views: filtering would live in the view, bypassing RLS (*explore*).
- A separate stock table with a trigger: more moving parts for the same result.
- Policies that query each other: infinite recursion.
- Checking active variants only in the adapter: the API would reveal the product.
- Granting reads to `authenticated` now: in stage 4 any signed-in account would inherit them.

### Decision 3: Drafts, publication and malformed products

**A draft needs only a name.** Status, position and origin have values from the writer or defaults. Slug, description, category, subcategory, brand, options, variants and images may be missing.

Publication is guarded in layers:

| Layer | Behavior |
|---|---|
| `check` on `products` | A published product must have a slug, a category and a non-blank description |
| Deferred constraint trigger on `products` and `variants` | At commit, every **active** variant of a **published** product has one value per option; otherwise the write fails |
| `private.is_visible` | A published product without active variants is stored but hidden, as the spec requires |
| `createProduct` in the adapter | Last defense against data the database did not catch |

The trigger is deferred so an option and its variants can change in one transaction. It ignores inactive variants, so old variants can keep their previous shape and id when an option is added. Its function lives in `private` as `security definer` with an empty `search_path`, so the result does not depend on who writes.

**A malformed product does not break the listing.** When `createProduct` rejects a row:

- Listings omit that product and report it to the server log with its slug.
- The product's own page fails with 500. A 404 would claim that it does not exist.

The adapter takes an `onInvalidProduct(slug, error)` callback that defaults to `console.error`, so tests can observe it. The in-memory adapter keeps failing when it is created, because its data is committed code.

**Alternatives considered**: failing the whole listing (one bad row closes the shop); omitting silently (hides a fault); rejecting publication without an active variant (contradicts the spec, which defines that state as hidden).

### Decision 4: Subcategories

**Choice**: a product stores its top category and, optionally, a subcategory. Composite foreign keys enforce the rules without triggers.

```sql
alter table public.categories
  add column parent_id uuid,
  add column parent_is_top boolean not null default true check (parent_is_top),
  add column is_top boolean generated always as (parent_id is null) stored,
  add unique (id, is_top),
  add unique (id, parent_id),
  -- The parent must itself be a top category: one level only.
  add constraint categories_one_level foreign key (parent_id, parent_is_top)
    references public.categories (id, is_top);

alter table public.products
  drop constraint products_category, -- slice 1; replaced below
  add column subcategory_id uuid,
  add column category_is_top boolean not null default true check (category_is_top),
  add constraint products_top_category foreign key (category_id, category_is_top)
    references public.categories (id, is_top),
  add constraint products_subcategory foreign key (subcategory_id, category_id)
    references public.categories (id, parent_id),
  add check (subcategory_id is null or category_id is not null);
```

Postgres skips a composite foreign key when one of its columns is null, which is what makes the parent and subcategory optional. If a generated column cannot be referenced this way **[V7]**, a trigger replaces `is_top`.

Two foreign keys from `products` to `categories` remain, so an embedded read is ambiguous without a hint. The adapter always names the constraint: `category:categories!products_top_category(...)` and `subcategory:categories!products_subcategory(...)`.

| Topic | Rule |
|---|---|
| URLs | `/categorias/indumentaria` and `/categorias/indumentaria/mujer` |
| 404 | Unknown category or subcategory; a subcategory under the wrong parent; a subcategory slug used as a top category |
| Slug uniqueness | Unique among siblings: `unique nulls not distinct (parent_id, slug)` replaces the slice 1 constraint. It needs PostgreSQL 15 or later **[V0]** |
| Category order | `position` among siblings |
| Product order | One global order. A category or subcategory page is that order, filtered |
| Parent listing | Products whose category matches, with or without a subcategory; each appears once |
| Subcategory listing | Products whose subcategory matches |

The port returns top categories with their subcategories nested. The filter takes `categorySlug` and an optional `subcategorySlug`, so a subcategory cannot be requested without its parent.

Navigation shows the three top categories, plus the subcategories of the current one. A subcategory page is titled `Mujer - Indumentaria | MoveFit`. Its heading is the subcategory name, and the navigation marks and links the parent. The home page shows top categories only. A product page shows and links its category and, when it has one, its subcategory; without one it shows no empty label.

**Alternatives considered**

- Flat URLs (`/categorias/mujer`): slugs would have to be unique across the site, and the URL would not show the parent.
- One `category_id` pointing at the deepest level: every parent listing must resolve descendants, and a mismatch between category and subcategory cannot be expressed or tested.
- Ordering a parent page by subcategory: the owner could not feature a product.

### Decision 5: Images

**Choice**: a private bucket and a small route handler, `src/app/imagenes/[...path]/route.ts`. It reads the file through Storage with the publishable key, so the policy in Decision 2 applies to every image.

```text
<Image src="/imagenes/demo/<hash>.webp"> -> /_next/image -> /imagenes/... -> Storage (RLS)
```

This solves three problems at once:

- **Draft photos stay private.** A public bucket serves any object by URL, whatever the product status (*explore*).
- **`next/image` works locally with no configuration.** The optimizer rejects upstream private IPs by default, but it resolves relative URLs through the app's own request handler (*source*: `server/image-optimizer.js`, `fetchInternalImage`) **[V8]**.
- **The build needs no env value**, and `next.config.ts` does not change.

| Topic | Rule |
|---|---|
| Path | `<origin>/<sha256>.<ext>`, checked by the database and the route: `^(store\|sample\|demo)/[0-9a-f]{64}\.(jpg\|png\|webp)$` |
| Names | The SHA-256 of the file's content, for every origin. Sample files are committed under their hash, and a test checks that it matches |
| Response | Stored content type, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=3600` |
| Not stored or not visible | 404, without saying which |
| Storage failure | 500 |
| Alternative text | `<product>: <alt>` when `alt` is set, otherwise `<product>, imagen 2 de 3` |
| No images | The current placeholder, with its current text |

**A record whose file is missing** leaves the page intact. The image request returns 404 and the browser shows the alternative text inside the image area, which has a fixed shape. This needs no client code. The loader checks files before writing, so it should happen only if someone deletes a file.

**Limits to document**: an image that was public can stay reachable at a known URL after its product is archived, in two ways.

- The optimizer caches results for at least four hours and cannot invalidate them (*docs*: `components/image.md`, `minimumCacheTTL`).
- Anyone who can read an object may be able to create a signed URL for it with the publishable key, with an expiry they choose **[V8]**.

Neither URL can be guessed, and neither reaches the image of a product that was never published.

**Gallery**: it follows the variant selector, using links and no client component. `?imagen=3` selects an image. Each control is named "Imagen 3 de 3" and the selected one has `aria-current="true"`. Links use `replace`, `scroll={false}` and `prefetch={false}`. Image links keep `variante`, and option links keep `imagen`, through one `productHref` helper. A missing, invalid or repeated `imagen` shows the first image. One image means no controls.

**Fallback if [V8] fails**: a public bucket with hashed names, still behind the route, with the limit documented as the spec allows.

**Alternatives considered**

- Signed URLs: they change on every request, which defeats the image cache, and they still point at a private IP.
- `dangerouslyAllowLocalIP`: Next.js documents it as an SSRF risk.
- `unoptimized`: full-size photos on phones, and drafts would still need a private bucket.
- A client-side carousel: more code, and it fails without JavaScript.

### Decision 6: The notice comes from the data

**Choice**: the port gains `isDemo(): Promise<boolean>`, true when at least one **visible** product has origin `demo`.

| Catalog | Notice |
|---|---|
| Any visible demo product, alone or beside others | "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados." |
| Anything else, including an empty catalog | "Catálogo de muestra: los productos y precios son ejemplos." |

`src/app/(catalog)/layout.tsx` becomes async and chooses the text. There is no separate flag to forget: removing the demo rows changes the notice on the next request. `origin` never becomes a field of `Product`, so components cannot depend on it.

A layout stays mounted during client navigation, so a tab opened before a load can show the old notice. **Reload the page after loading or removing the demo, and before a screenshot.**

**Alternatives considered**: an env variable (goes stale); a settings row (must be kept in sync); an `origin` on every public product (leaks a storage fact into the domain model).

### Decision 7: One database, protected by a guard

**Choice**: database and e2e tests use the same local stack as development. Before touching anything, they check who owns the data.

| Found by `test:db` or `test:e2e` | Behavior |
|---|---|
| Any `store` product, brand or subcategory | **Stop and change nothing.** The message says that hand-entered data was found, lists up to five names, and says to keep it and not run the tests on this database. It never suggests a reset |
| Otherwise, any `demo` product | **Stop and change nothing.** The message says to run `demo:remove`, then the tests, then `demo:load` |
| Neither | Clear the whole catalog, run, then restore the fictional catalog |

The guard ignores top categories, because every database has them. Clearing deletes them too, since the contract suite needs its own. Restoring puts the three back with their names and positions.

A demo is reproduced from its file, so removing it loses nothing. **Hand edits to `sample` or `demo` rows are disposable**: any load, removal or test run may discard them. Data worth keeping must have origin `store`, which is the default for a row added by hand.

Test rows of origin `store` have names that start with "Test fixture". If a killed run leaves some behind, the listed names identify them, and `db:reset` with its confirmation flag clears them.

**`db:reset` is guarded too**, because it deletes everything:

| State | Without the flag | With `-- --delete-store-data` |
|---|---|---|
| No `store` product, brand or subcategory | Reset | Reset |
| `store` rows exist | Refuse, list up to five names, exit non-zero | Reset |
| Catalog tables do not exist | Reset: there is nothing to lose | Reset |
| Database unreachable, or the check fails for another reason | Refuse, say that hand-entered data could not be ruled out, exit non-zero | Skip the check and let the CLI report its own result |

The local-only check applies in every case. Running the Supabase CLI directly bypasses this guard, and the README says so.

| Alternative | Why not |
|---|---|
| A second Supabase stack | Doubles containers and memory on a limited machine, and duplicates configuration and ports |
| A separate database in the same Postgres | The API and Storage services are bound to one database |
| A separate schema | Migrations, policies and grants would need a schema parameter |
| Reload without a guard | A test run would silently erase the demo just before a screenshot |

Test files run one at a time (`fileParallelism: false`), and Playwright stays at one worker.

### Decision 8: Writer and demo loader

**Choice**: `scripts/catalog/` holds the local tools, run with `tsx`. They connect directly to Postgres with the `postgres` package, because supabase-js cannot group several writes in one transaction.

**File**: `demo/catalog.json`, with photos in `demo/images/`. `/demo/` is git-ignored before any file is created. The committed example is in `scripts/catalog/demo-example/`.

```json
{
  "formatVersion": 1,
  "placeholderStock": 10,
  "subcategories": [
    { "category": "indumentaria", "slug": "mujer", "name": "Mujer" }
  ],
  "products": [
    {
      "slug": "remera-ejemplo",
      "name": "Remera de ejemplo",
      "brand": "Marca Ejemplo",
      "category": "indumentaria",
      "subcategory": "mujer",
      "description": "Remera lisa de ejemplo.",
      "options": ["Color"],
      "variants": [{ "values": ["Negro"], "priceArs": 10000 }],
      "images": [{ "file": "remera.png", "alt": "vista de frente" }]
    }
  ]
}
```

- `placeholderStock` is the only stock in the format, and it applies to every variant. Unknown keys are rejected, so nobody can enter a stock quantity as if it were real.
- `priceArs` is a whole number of pesos, as in the source. The loader multiplies it by 100.
- `brand`, `subcategory`, `options` and `images` may be omitted. Array order is display order.

**Load sequence**

1. Refuse a non-local target, then check that the database, the API and Storage respond.
2. Validate everything: shape (Zod), then slugs, category references, `createProduct` rules, forbidden claims in descriptions, and that each photo exists, is at most 5 MB and has the content its extension states. Report every problem with its location, for example `products[4].variants[1].priceArs`.
3. Refuse if a product slug is already used by a `store` product. Brands and subcategories are never conflicts, because they are reused.
4. Upload photos that are not stored yet. Names are content hashes, so an existing object is already correct.
5. In one transaction:
   - delete `sample` and `demo` products, with their variants and image rows;
   - delete `sample` and `demo` brands and subcategories that no remaining product uses;
   - insert the file's rows, reusing a stored brand with the same `lower(name)` and a stored subcategory with the same parent and slug.
6. After the commit, delete `demo/` objects that no row uses.

**Shared brands and subcategories**: one that a `store` product uses survives a load or removal exactly as it was, including its name, position and origin. The next load reuses it without changing it. If the file gives it a different name or position, the load succeeds and warns that the stored one was kept.

If step 4 or 5 fails, the transaction rolls back, the objects uploaded in this run are deleted, and the previous catalog is intact. If only step 6 fails, the catalog is correct and the command exits non-zero. Unused objects are not readable by visitors, and the next run removes them.

**The demo view shows only demo products** (a working assumption). A load removes the fictional products, and `npm run db:seed` restores them after `demo:remove`. `db:seed` refuses to run while demo products exist, so the two never mix. No loader or removal command deletes a `store` row; if `store` products exist, the load warns that they will also be visible.

**`db:seed` replaces only `sample` data.** It deletes `sample` products, then `sample` brands and subcategories that no remaining product uses, and inserts the fictional catalog with the same reuse and slug rules.

**After a load, the demo products equal the file.** Products dropped from the file disappear. Product and variant ids are derived from the origin, slug and option values, so reloading an unedited file gives the same ids, URLs and order.

**Removal** deletes demo products, then demo brands and subcategories that no remaining product uses, then the `demo/` objects. A brand or subcategory still used by another product stays unchanged. With nothing to remove, it succeeds. It never touches the local file or photos.

**Local only**: `SUPABASE_URL` and `SUPABASE_DB_URL` must both have the host `127.0.0.1`, `localhost` or `[::1]`, and the database URL must have no query string, because one could redirect the connection. There is no override flag.

**Stack not running**: `db:seed`, `demo:load` and `demo:remove` run the same reachability check as the tests before anything else. They exit non-zero with the same message. Inside `db:reset`, the seed step waits up to 60 seconds, because services may still be restarting **[V0]**.

**Forbidden claims** are a short committed list of Spanish terms, checked in descriptions. It catches slips; the spec's manual review is still required.

**Alternatives considered**

- A SQL function called through the API: demo code would live in the schema permanently.
- `supabase/seed.sql` for fictional data: it would duplicate the TypeScript sample catalog and drift. The SQL seed is disabled.
- YAML, CSV or a TypeScript file: a new parser, no nesting, or executable data.
- Updating rows in place: more code than replacing them, with the same result.

### Decision 9: Composition, configuration and failure

```ts
// src/composition/catalog.ts
let catalog: CatalogRepository | undefined;

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Prices and stock must never be frozen at build time.
  return (catalog ??= createSupabaseCatalog(
    createSupabaseClient(readSupabaseConfig(process.env)),
  ));
}
```

Configuration is read on the first request, never on import, so the build needs none. Slice 5 adds `getImageStore()` in the same way.

| Variable | File | Used by |
|---|---|---|
| `SUPABASE_URL` | `.env.local` | Application and tools |
| `SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Application and access tests |
| `SUPABASE_SECRET_KEY` | `.env.tools.local` | Tools and tests, for Storage only |
| `SUPABASE_DB_URL` | `.env.tools.local` | Tools and tests |

Two files keep the secret out of the application process: Next.js loads `.env.local`, not `.env.tools.local`. The user creates both files, and an `.env.example` with the four names and no secret values. No variable has the `NEXT_PUBLIC_` prefix.

`readSupabaseConfig` names a missing variable without printing any value, and it rejects a publishable key that starts with `sb_secret_`. The client uses `persistSession: false` and a custom `fetch` that adds `cache: "no-store"` and `AbortSignal.timeout(5000)`. Next.js documents that `no-store` fetches on every request (*docs*: `functions/fetch.md`). A unit test passes a recording `fetch` and checks that both database and Storage calls use it **[V4]**.

| Situation | Response |
|---|---|
| Missing configuration, unreachable database, timeout, API error | 500, `src/app/error.tsx` |
| Unknown or hidden product, category or subcategory | 404, `not-found.tsx` |
| Category with no products | 200 with the empty message |

supabase-js returns errors instead of throwing (*explore*), so one `unwrap` helper throws for every query.

There is **one** error file, `src/app/error.tsx`. An error file does not wrap the layout of its own segment (*docs*: `file-conventions/error.md`), and the catalog layout now reads data. The root-level file covers the home page, that layout and every page. It is a client component, shows neutral Spanish text with "Reintentar" (`retry()`), and never shows `error.message`. *Source* suggests that a render error sets status 500; the HTML before JavaScript runs is unknown **[V5]**. If the status or the page does not meet the spec, slice 2b stops for a redesign or a spec decision.

**Alternatives considered**: falling back to sample data (hides an outage behind invented prices); validating env values on import (breaks the build); choosing the source with an env variable (a wrong value would show fictional products).

### Decision 10: Domain and port changes

```ts
// product.ts
export interface Category { readonly slug: string; readonly name: string }
export interface TopCategory extends Category {          // slice 4
  readonly subcategories: readonly Category[];
}
export interface ProductImage {                          // slice 5
  readonly path: string;
  readonly alt: string | null;
}
export interface Product {
  // existing fields, plus:
  readonly brand: string | null;                         // slice 3
  readonly subcategory: Category | null;                 // slice 4
  readonly images: readonly ProductImage[];              // slice 5
}

// record.ts
export interface ProductRecord {
  // existing fields, plus:
  readonly brand: string | null;                         // slice 3
  readonly subcategorySlug: string | null;               // slice 4
  readonly images: readonly ProductImage[];              // slice 5
}
export type DataOrigin = "store" | "sample" | "demo";
export interface CatalogSeed {
  readonly origin: DataOrigin;                           // slice 2
  readonly categories: readonly TopCategory[];
  readonly products: readonly ProductRecord[];
}

// repository.ts
export interface CatalogRepository {
  listCategories(): Promise<readonly TopCategory[]>;
  listProducts(filter?: {                                // slice 4
    readonly categorySlug: string;
    readonly subcategorySlug?: string;
  }): Promise<readonly Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
  isDemo(): Promise<boolean>;                            // slice 6
}
export interface ProductImageStore {                     // slice 5
  /** Null when the image is not stored or not visible. */
  read(path: string): Promise<{ body: Blob; contentType: string } | null>;
}
```

Until slice 4, `categorySlug` stays optional as it is today, so slice 2 runs the contract suite unchanged. Making it required breaks the suite's `slugs(categorySlug?)` helper, which passes `{ categorySlug: undefined }`. Slice 4 changes that helper to pass no filter when there is no slug; its assertions stay the same.

The domain imports nothing new. `publishProduct` stays for the in-memory adapter and for validating the demo file. The Supabase adapter never sees stock, so it maps `in_stock` to `availability` and calls `createProduct`.

## Data Flow

```text
Visitor -> page or layout -> getCatalog() -> Supabase adapter -> API -> Postgres
                                 |            (publishable key)     (grants, RLS)
                                 +-> createProduct -> Product (no stock)
        -> /_next/image -> /imagenes/... -> image store -> Storage (RLS)

db:seed, demo:load, tests -> writer -> Postgres (one transaction, local only)
                                   +-> Storage  (secret key, local only)
```

## Commands

| Command | Action | Needs the stack |
|---|---|---|
| `npm run db:start` / `db:stop` | Start or stop local Supabase | Docker |
| `npm run db:reset` | Rebuild from migrations, then `db:seed`. **Deletes everything, including the demo.** Refuses while `store` rows exist, unless run with `-- --delete-store-data` | Yes |
| `npm run db:seed` | Load or restore the fictional catalog; replaces only `sample` data | Yes |
| `npm run test:db` | Access, schema, contract, image and demo tests | Yes |
| `npm run test:e2e` | Prepare fictional data, build, then run Playwright | Yes |
| `npm run demo:load` | Load `demo/catalog.json`; another path can follow `--` | Yes |
| `npm run demo:remove` | Remove all demo data | Yes |
| `npm test`, `lint`, `typecheck`, `build` | Unchanged | No |

To show the demo: `demo:load`, open the site, check the notice, and take the screenshots. To go back: `demo:remove`, then `db:seed`.

## File Changes

| File | Action | Slice |
|---|---|---|
| `supabase/config.toml` (or the name the CLI creates), `supabase/migrations/*_base.sql` | Create | 1 |
| `vitest.db.config.mts`, `tests/db/{global-setup,schema.test,access.test}.ts` | Create | 1 |
| `scripts/catalog/env.ts`, `tests/scripts/env.test.ts` | Create: variables, local-only and reachability checks | 1 |
| `vitest.config.mts` | Modify: exclude `tests/db/**` | 1 |
| `package.json`, lockfile, `.gitignore` | Modify | 1, 2, 6 |
| `src/adapters/supabase/{config,client,catalog}.ts`, `tests/adapters/supabase/*.test.ts` | Create | 2 |
| `scripts/catalog/{store,cli}.ts`, `tests/db/catalog.test.ts` | Create: writer, test and reset guards, contract runner | 2 |
| `src/domain/catalog/record.ts`, `src/adapters/in-memory/sample-catalog.ts` | Modify: `origin`, UUID ids | 2 |
| `src/composition/catalog.ts` | Modify | 2, 5 |
| `src/app/error.tsx`, `tests/e2e/{failure,live-data}.spec.ts` | Create | 2 |
| `playwright.config.ts`, `tests/e2e/product.spec.ts` | Modify | 2 |
| `supabase/migrations/*_brands.sql` | Create | 3 |
| `src/domain/catalog/*`, both adapters, `store.ts`, contract, sample data | Modify | 3, 4, 5, 6 |
| `src/app/_components/{product-card,product-detail}.tsx` | Modify | 3, 4, 5 |
| `supabase/migrations/*_subcategories.sql` | Create | 4 |
| `src/app/(catalog)/categorias/[slug]/[subcategory]/page.tsx` | Create | 4 |
| `src/app/_components/category-nav.tsx`, category page | Modify | 4 |
| `supabase/migrations/*_images.sql`, `src/adapters/supabase/image-store.ts` | Create | 5 |
| `src/app/imagenes/[...path]/route.ts`, `src/app/_components/{product-gallery.tsx,product-href.ts}` | Create | 5 |
| `src/app/_components/option-selector.tsx`, product page | Modify | 5 |
| `scripts/catalog/images.ts`, `scripts/catalog/sample-images/*.png`, `tests/db/images.test.ts` | Create | 5 |
| `scripts/catalog/demo-file.ts`, `scripts/catalog/demo-example/**` | Create | 6 |
| `tests/scripts/demo-file.test.ts`, `tests/db/demo.test.ts` | Create | 6 |
| `src/app/(catalog)/layout.tsx` | Modify: notice | 6 |
| `README.md`, `openspec/config.yaml` | Modify | Each slice |

`next.config.ts` does not change, although the proposal expected it to. The fictional seed is TypeScript plus images under `scripts/catalog/`, not SQL under `supabase/`.

**New packages**, pinned: `@supabase/supabase-js` (runtime); `supabase`, `postgres`, `tsx` and `zod` (development). Zod 4.6.7 is already in the lockfile as a transitive development dependency.

## Testing Strategy

| Layer | Command | Proves |
|---|---|---|
| Unit | `npm test` | Domain rules, configuration errors, row mapping, malformed rows, local-only check, demo file validation, contract on the in-memory adapter |
| Database | `npm run test:db` | Constraints, grants, RLS, Storage access, contract on the Supabase adapter, loader |
| Browser | `npm run test:e2e` | Pages, 404 and 500, live data, gallery, navigation |

**Contract seeding**: the database runner passes `create(seed)` by clearing the catalog, calling the writer, and returning the adapter built with the publishable key. The runner clears its data at the end, and the global teardown restores the fictional catalog. Slice 2 changes no assertion. Later slices add cases and keys for both adapters at once.

**Images in the contract** are records only. Real files are covered by `images.test.ts` and e2e, with the neutral sample images.

**Access tests** use the publishable key through the API, as an attacker would. Each negative test first proves with the direct connection that the hidden row exists, so an empty result means "denied" and not "missing".

**Stack down**: `global-setup.ts` and the e2e preparation check the database and the API first, then exit non-zero with "The local database is not running. Start Docker and run npm run db:start." Nothing is skipped.

**Failure tests** need an application that cannot reach its data. Playwright starts two more servers from the same build: port 3101 points at a closed port, and port 3102 has empty configuration values. They wait on `port`, because Playwright's `url` check does not accept a 500 (*source*: `playwright/types/test.d.ts`). The build moves from Playwright's server command to the `test:e2e` script, because top-level servers start before `globalSetup` (*source*: the `webServer` comment in the same file).

**Demo tests** use the committed example and inline fictional data in a temporary folder. They never read `/demo/`.

### Observed RED order

RED is a failed assertion, or a missing module for the first test of a unit. A stopped stack is not RED.

| Slice | Order |
|---|---|
| 1 | Local-only check; each constraint, including fractional price and stock; draft with only a name; incomplete publication; option mismatch at commit; **table exists but `anon` cannot read it**; published rows readable; draft, archived, inactive and all-inactive hidden; stock select, filter and sort denied; every write denied; privilege list |
| 2 | Configuration errors; row mapping; malformed row omitted in lists and thrown by slug; contract on Supabase; test guard messages for demo and store rows; seed leaves store rows alone and restores missing top categories; seed with the stack down; each row of the `db:reset` table; price and status change on the next request; 500 for both faulty servers; 404 unchanged |
| 3 | Domain field; contract; duplicate brand; draft-only brand hidden; card and detail |
| 4 | Domain and contract for parent and child lists; depth and wrong-category writes rejected; subcategory page; wrong parent 404; navigation; product page shows and links its subcategory, and shows no label without one |
| 5 | Domain and contract; draft image record and file hidden; upload and delete denied; route 200 and 404; placeholder; gallery keeps the variant; keyboard; missing file keeps the page at 200 with its text |
| 6 | Each file error with its location; invalid file changes nothing; load; load twice; edited file drops products; sample replaced; seed refused over a demo; shared brand and subcategory survive load, removal and a second load; load and removal with the stack down; notice in each state |

The reset guard's decision is a function of the database state and the flag, so its tests never run a real reset.

For policies, write the negative test against a temporarily permissive state first, or it passes without proving anything. Record which tests are guards that passed on their first run.

## Threat Matrix

This change adds pages, one route handler and local scripts. None of it classifies files, runs Git or automates pull requests.

| Boundary | Applicability |
|---|---|
| Documentation-like paths | N/A: nothing classifies or executes files; demo files are data |
| Git repository selection | N/A: no code invokes Git |
| Commit state | N/A: commits are manual steps |
| Push state | N/A: no push is authorized or automated |
| PR commands | N/A: no PR automation |

Relevant input boundaries:

| Input | Handling |
|---|---|
| `[slug]`, `[subcategory]` | Exact match through the query builder; never concatenated into a filter string |
| `/imagenes/[...path]` | Full regular expression match, then RLS. No user-supplied host or bucket |
| `variante`, `imagen` | Single known value; otherwise the default |
| Demo `images[].file` | Plain file name only. Separators and `..` are rejected, so it cannot read outside `images/` |
| Tool target | Local hosts only |
| `db:reset` subprocess | One fixed `supabase db reset` command with no user text in it. Unknown arguments are rejected |
| Error page | Generic text; details go to the server log |

## Delivery

Slices are commits on `desarrollo`. These are authored lines, including tests and docs. The tasks phase makes the binding forecast.

| Slice | Content | Estimate |
|---|---|---|
| 1 | Tooling, base schema, access tests | 380 |
| 2a | Adapter, writer, contract | 350 |
| 2b | Composition, error page, e2e preparation, guarded reset | 330 |
| 3 | Brand | 180 |
| 4 | Subcategories | 350 |
| 5a | Image storage, adapter, route | 300 |
| 5b | Card, gallery, sample images | 230 |
| 6a | Demo file, validation and example | 290 |
| 6b | Load, removal, notice | 330 |

In slice 1, `db:reset` is the plain CLI command, because no tool stores data yet. Slice 2b replaces it with the guarded one.

The total is about 2,740 lines, above the proposal's 1,500-2,150. Slices 2, 5 and 6 would each exceed 400 lines, so the design splits them. **The user must approve this before apply.**

## Migration / Rollout

No existing data is migrated, and nothing is deployed. Each slice adds a forward migration, and `db:reset` applies them all. Rollback follows the proposal: remove the demo, revert commits in reverse order, then reset.

### Notes for later stages

**Stage 4 (panel)** can add write access by migration alone:

- A `private.is_owner()` check, grants to `authenticated`, and owner-only policies, including the `store/` prefix in Storage.
- The public site keeps using the publishable key without a session, so an owner who is signed in still sees what visitors see.
- Do not grant `delete` on `variants`.
- Saving a product with its variants needs one transaction, probably through a database function.
- Recheck the test guard: hand-entered local data will then be common.

**Stage 7 (hosting)**: check image cache settings, backups, default grants on a hosted project, and retiring the notices. The sample notice shows whenever there is no demo, so it must be retired before definitive data is public.

The API may cap the rows it returns **[V3]**. The current catalog is far below the documented default, but pagination is needed before it grows close to it.

## Checks to Run in Apply

| ID | Slice | Check | If it fails |
|---|---|---|---|
| V0 | 1, first | Docker runs; the pinned CLI installs with `npm ci`; `start`, `status`, `db reset` and `stop` work; `db reset` acts only on the local stack; `stop` keeps the data. Record the config file name, key names, PostgreSQL version (15 or later), readiness after a reset, memory use, and which unused services can be disabled. `git status` shows no local Supabase state: ignore `supabase/.temp/` and `supabase/.branches/` in the root `.gitignore`, plus whatever else appears | Stop and report before writing the schema |
| V1 | 1 | The API returns `numeric` price as a JSON number | Convert and validate it in the adapter's row mapping |
| V2 | 1 | Helper bypasses RLS, is not callable through the API, and policies work without a grant on `is_active` | Grant `is_active`; review ownership |
| V3 | 1 | The publishable key maps to `anon` locally; the row limit in the configuration | Use the local key that does; document it |
| V4 | 1-2 | `tsx` resolves `@/`; `postgres` runs one transaction; `process.loadEnvFile` keeps variables already set; the custom `fetch` reaches both database and Storage calls | Use relative imports; pass values explicitly; wrap the calls that skip it |
| V5 | 2 | Status 500 and visible Spanish text, for page, layout and missing configuration; 404 still works with an async layout | **Stop slice 2b** for a redesign or a spec decision, and report what appears without JavaScript |
| V6 | 2 | An empty variable is not replaced from `.env.local`; three servers fit in memory | Run the faulty servers one at a time |
| V7 | 4 | Generated column as a foreign key target; embedding through named composite keys | Trigger; join categories in the adapter |
| V8 | 5 | Bucket creation by migration; private download with the publishable key under RLS; the optimizer reads `/imagenes/...`; how Storage reports "missing" and "denied"; whether `db reset` clears files; whether the publishable key can create a signed URL for a visible image, and that it cannot for a draft's | Declare the bucket in the configuration; public bucket fallback |

## Open Questions

None blocks the tasks phase.

- [ ] User: approve nine commits of up to about 380 lines instead of six slices.
- [ ] Owner: is one subcategory level enough for clothing? Needed before slice 4. Default: yes.
- [ ] Assumption to confirm when convenient: loading the demo replaces the fictional products, so screenshots show only demo products.
