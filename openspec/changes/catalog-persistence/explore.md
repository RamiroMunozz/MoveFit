## Exploration: catalog-persistence

Date: 2026-12-29. Branch `desarrollo`. Read-only. CodeGraph: no `.codegraph/` index and no shell available to create one; file tools used.

### Current State (verified)

- Port: `listCategories`, `listProducts({categorySlug?})`, `getProductBySlug`; only published products and active variants, in display order; infrastructure failures reject (`src/domain/catalog/repository.ts:3-15`).
- `Product` = slug, name, description, one category, `optionNames` (0-2), non-empty variants {id, optionValues, price, availability} (`src/domain/catalog/product.ts:16-31`). `createProduct` enforces one value per option, unique combination, unique id, at least one variant.
- `publishProduct` derives availability from `stock` and filters inactive variants (`src/domain/catalog/record.ts:38-59`). A database adapter reading with a public key never sees stock, so it cannot call it; it must build `ProductInput` with `availability` and call `createProduct`.
- `src/composition/catalog.ts:9-14` picks the source and calls `connection()`.
- Contract suite `tests/contract/catalog-repository.contract.ts` takes `create(seed: CatalogSeed)`. It requires: category and product display order independent of alphabet; an empty category; draft, archived and all-inactive products hidden; variant order preserved (ids are UUID-shaped, out of numeric order); exact public key sets for category, product and variant (lines 221-249).
- UI uses one hard-coded placeholder image (`product-card.tsx:14-20`, `product-detail.tsx:38-46`). No `error.tsx` exists under `src/app`.
- Sample notice text is in `src/app/(catalog)/layout.tsx:16`.
- `tests/adapters/in-memory/sample-catalog.test.ts` pins exactly three categories and seven products; e2e specs pin names, prices, variant ids (`product.spec.ts:54,234`) and the notice.
- Specs: `openspec/specs/catalog-browsing/spec.md` says exactly three categories "without subcategories" (lines 16-18), sample data MUST be fictional, no real brands, no health claims, placeholder images (lines 254-262), prices with two decimals (85-87), stock never sent to browser (210-219), build MUST NOT need a database or secret (304-306), data-source tests independent of source (314-322).
- `playwright.config.ts`: one worker, builds and starts the app. `vitest.config.mts` includes `tests/**/*.test.ts`. `package.json` has no Supabase packages.

### Real catalog fit (verified against the extracted text)

Count is 58: supplements 15 (protein 4, creatine 4, pre-workout 3, health 4), shakers 3, bottles 9, protein bars 5, women 17 (tops 11, bottoms 6), men 9 (shorts 4, shirts 5). All prices are whole pesos, so centavos = pesos x 100. Name/price pairing was rechecked by column position.

Fits today:
- Whey Protein Star Nutrition 2lb: one option `Sabor`, 5 values, one price.
- Creatine, pre-workout, shakers, bottles: no options, one variant.
- Men's shorts: one option `Talle` (M, L, XL, XXL).
- Women's garments: one option `Color`.

Does not fit or is incomplete:
- Women's garments have no sizes; men's have no colours ("Consultar color", "Colores disponibles"). Model only what is printed; add the second option later. There is no "ask us" state.
- Stock is not in the catalog, while `stock` is required.
- Category depth is three for clothing (Indumentaria > Femenina > Superior/Inferior; Masculina > Shorts/Remeras). "One subcategory level" is not enough without flattening names such as "Mujer - Superior".
- Duplicate names: three "Barrita proteica INTEGRA" differing by flavor (natural single product with `Sabor`); "Bermuda rustica" NIKE vs ADI differ only by brand; four similar creatine monohydrates. Slugs need brand, weight or model code.
- Magnesium citrate powder 500 g and 60 capsules: two products, or one with a `Presentacion` option.
- Two bottles have identical printed specs but different prices. Ask the owner.
- Vegetal protein lists no flavor; ENA creatine lists no weight; KI-BAR says "assorted flavors" (not enumerable).
- Brand is absent for women's generic garments, so brand must be optional.
- "Conjunto Lain" is a single priced set, not a bundle; keep it as one product.
- Product descriptions contain health and performance claims, which the current spec forbids for sample data.

### Schema options

Options/variants:
| Approach | Pros | Cons | Effort |
|---|---|---|---|
| `option_names text[]` on product, `option_values text[]` on variant, check and unique constraints | Mirrors domain 1:1, simple adapter | Values not normalized; admin must keep them consistent | Low |
| Normalized options and values tables | Cleaner for admin, colour-linked images | More tables, joins, policies | High |

Recommend arrays. Other tables: `categories(id, slug, name, parent_id, position)`, `brands(id, slug, name)`, `products(..., category_id, brand_id null, status, position)`, `variants(id uuid, product_id, price_centavos bigint check >= 0, stock int check >= 0, is_active, position)`, `product_images(product_id, path, alt, position)`. Subcategory: self-referencing `parent_id` with depth enforced in code/constraint; `listProducts` for a parent must include descendants (new contract cases). Explicit `position` columns are required for the ordering contract.

Hiding stock:
| Approach | Pros | Cons |
|---|---|---|
| A. Stored generated `in_stock` + column grants that omit `stock` + RLS | RLS applies; no views; `stock` cannot be selected, filtered or ordered by anon | `select *` fails; explicit column lists |
| B. Definer view exposing availability, no base grants | One place for the projection | Views bypass RLS by default; filtering lives in the view |
| C. Separate stock table with no anon grant + trigger-maintained flag | Strong separation | More moving parts |
| D. Server reads with secret key | Trivial | Bypasses RLS; rejected |

Recommend A. PostgreSQL keeps privileges on generated columns separate from base columns. `security_invoker` views do not help on their own, because the caller still needs base privileges.

RLS: `anon` select only; products where `status = 'published'`; variants where `is_active` and parent published; images of published products. Gotcha (from Postgres behaviour, not tested here): a products policy that queries variants while the variants policy queries products causes infinite policy recursion; use a `security definer` helper in a non-exposed schema, or check "has active variant" only in the adapter (that would let the API return such a product's name).

Grants: new Supabase projects no longer expose new `public` tables automatically; migrations must `grant` explicitly to `anon` and `service_role` (seed and tests), and should `revoke all` first so behaviour is the same on either default. Whether the local stack follows the new default is not verified.

Images: public bucket, random object names; table stores the path. Public objects are readable by URL regardless of product status. No original photos exist, so images are optional with the current placeholder as fallback. `next/image` blocks local IPs by default (`dangerouslyAllowLocalIP: false` in Next 16.5.3), so local Storage needs either a development-only flag plus `remotePatterns`, or `unoptimized`; prefer `unoptimized` or an env-gated setting so the build needs no env. Use raster files, not SVG, in Storage.

### Local Supabase on Windows

- Install CLI as a pinned devDependency (`npm i -D supabase`, Node 20+) and run `npx supabase`; Scoop is the other documented option. Docker Desktop is the recommended runtime; the native runtime is not listed for Windows.
- `supabase init` creates the config (docs now say `config.jsonc`; convertible to TOML). `start`, `status`, `stop`, `db reset`; migrations in `supabase/migrations`; seeds default to `supabase/seed.sql`, run on first start and every reset.
- Buckets can be declared in config with `objects_path`, created and filled on start/reset.
- Unused services (realtime, edge runtime, studio, auth for now) can be disabled; analytics is off by default.
- pgTAP via `supabase test db` is available; RLS can instead be tested in Vitest through the API with the publishable key, which tests what the app really does.
- Unverified: Docker daemon state, image download time and size, Windows port reservation conflicts, output variable names of `supabase status -o env`, exact local key behaviour for the installed version.

Test isolation: the contract suite assumes an otherwise empty catalog. Options: (a) truncate and seed with the secret key per suite on the single local stack; (b) a second stack with different ports; (c) duplicate schema. Recommend (a), with each suite seeding what it needs. Keep `npm test` Docker-free; add `npm run test:db` for contract and RLS tests, which must fail loudly (not skip) when the stack is down. E2E then depends on Docker: its global setup seeds the fictional `sampleCatalog`, which keeps most existing assertions valid.

### Next.js data access

- Server-only `@supabase/supabase-js` client with the publishable key (anon role, RLS applies), `persistSession: false`. No `@supabase/ssr` until auth (stage 4). Secret key only in seed and test scripts. Docs: publishable is low privilege, secret bypasses RLS, legacy anon/service_role keys are slated for deprecation in early 2027.
- Variables such as `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (no `NEXT_PUBLIC_`). Read them lazily after `connection()` so the build needs no env. The user creates `.env*` files by hand.
- supabase-js returns `{ error }` instead of throwing: the adapter must throw to honour the port.
- Keep `connection()` for per-request rendering; no `loading.tsx` or Suspense above `notFound()`. Unknown slug returns null then 404; a database failure must be 500, never 404. Add a Spanish `error.tsx`.
- Keep the in-memory adapter for Docker-free tests. Composition should fail when config is missing, never fall back silently to fictional data.

### Seeding real data

The repository may be public. Never commit the phone number, keys or the PDF. Options: (a) commit real seed (names, prices, neutral rewritten descriptions); (b) git-ignored local seed, committing only fictional data; (c) make the repo private first. Recommend: tests use fictional data only; the real catalog is a separate seed command, committed only after the user decides on publication. Missing values: do not invent sizes or colours; stock needs an explicit, labelled development placeholder (not presented as real) with a visible notice "Catalogo de prueba: precios y disponibilidad sin confirmar" (with proper Spanish accents). Using real data requires modifying the sample-data requirements in the spec.

### Affected Areas

- `src/domain/catalog/{product,record,repository,listing}.ts` - brand, subcategory, images; filter semantics
- `src/adapters/in-memory/*`, new `src/adapters/supabase/*`, `src/composition/catalog.ts`
- `src/app/**` - card, detail gallery, category nav and pages, notice, `error.tsx`; `next.config.ts`
- `tests/contract`, `tests/domain`, `tests/adapters`, `tests/app`, `tests/e2e`, Playwright and Vitest config
- new `supabase/` (config, migrations, seed, images); `package.json`; `README.md`; `openspec/config.yaml`
- specs: `catalog-browsing` (modified), `project-tooling` (prerequisites, commands), new `catalog-persistence`

### Recommendation

Persist the current model first, prove parity, then extend. This validates Docker, grants and RLS against an unchanged contract before the model moves; the cost is a second migration.

### Size and slicing (estimate, authored lines, lockfile excluded)

| Slice | Content | Lines |
|---|---|---|
| 1 | Supabase tooling, base schema, grants, RLS, RLS tests | 300-400 |
| 2 | Supabase adapter, contract harness, composition, error page, e2e seeding | 250-400 |
| 3 | Brand and subcategories: domain, both adapters, migration, nav | 350-450 |
| 4 | Multiple images and Storage, gallery, image config | 250-350 |
| 5 | Real catalog seed (58 products), notice, spec and docs | 400-800, mostly data |

Total about 1,550-2,400. 400-line budget risk: High. Chained slices recommended; slice 5 is a candidate for a size exception.

### Risks

- Docker daemon not running at last check; the whole stage is blocked without it.
- Stock leak or draft leak through wrong grants or policies; needs negative tests with the publishable key.
- Policy recursion between products and variants.
- E2E now requires Docker, and there is no CI.
- Third-party brand names and health claims need a decision before publication.

### Ready for Proposal

Yes, after the product decisions below (the proposal can start with stated defaults).

1. Clothing hierarchy: three levels, or two with combined names.
2. Unknown stock: labelled development placeholder, or a new "consult availability" state.
3. Commit the real catalog to a repo that may be public, keep it local, or make the repo private; keep or rewrite descriptions with health claims.
4. Whether to show third-party brands on the public site.
5. Prices with or without ",00".
6. Delivery: approve chained slices (ask-on-risk).

### Sources

- https://supabase.com/docs/guides/local-development/cli/getting-started
- https://supabase.com/docs/guides/local-development/cli/config
- https://supabase.com/docs/guides/local-development/seeding-your-database
- https://supabase.com/docs/guides/local-development/cli/testing-and-linting
- https://supabase.com/docs/guides/api/api-keys
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/postgres/column-level-security
- https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically
- https://www.postgresql.org/docs/current/ddl-generated-columns.html
- https://github.com/orgs/supabase/discussions/12390 (storage seeding, from search summary)
- `node_modules/next/dist/docs/app/api-reference/components/image.md:906-930`, `node_modules/next/dist/shared/lib/image-config.js:115`
