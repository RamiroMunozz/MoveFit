# Proposal: Catalog Persistence

## Intent

The public catalog is served from a local Supabase database instead of from code, using a data model that the store owner can later manage himself.

Today every product lives in a TypeScript file, so any change needs a developer. The owner will enter the whole real catalog through the admin panel (stage 4). That panel needs a database, access rules and a model that covers brand, subcategories and several images. This change delivers that foundation, plus a local demo catalog so the user can show the project to the owner. **It does not deliver the definitive catalog or a way to edit it.**

For visitors, the existing pages keep working. They gain subcategory pages, a brand on products that have one, and an image gallery.

## Scope

### In Scope

- Local Supabase stack with versioned migrations, explicit grants and row-level security (RLS).
- A Supabase adapter behind the existing `CatalogRepository` port, verified by the same contract suite as the in-memory adapter.
- Model extended with optional brand, optional subcategory and zero or more ordered images.
- Subcategory pages and navigation, brand display and image gallery.
- Product images in Supabase Storage, with the current placeholder as fallback.
- Drafts that can be stored incomplete and stay hidden from visitors.
- Fictional seed data in the repository, a separate database test command, and a Spanish error page for data-source failures.
- A [local demo catalog](#local-demo-catalog): a separate command that loads and removes filler products from a file that is never committed.

### Out of Scope

| Deferred | Where |
|---|---|
| Admin panel, login and the owner's write access | Stage 4 |
| Cart and WhatsApp order | Stage 5 |
| Visual branding | Stage 6 |
| Hosted Supabase, deployment | Stage 7, once the project is finished |
| Definitive catalog data | Entered and corrected by the owner through the panel |
| Publishing the demo or showing it from another machine | Not authorized; needs its own decision |
| Bundles ("combos"), search, offer prices | Later, each with its own proposal |

No remote operation is authorized. Online payment remains out of scope for v1.

## Decisions and Assumptions

### User decisions (settled)

- A local Supabase database behind the existing port, with RLS and product images in Storage.
- Brand, multiple images and subcategories are part of this change.
- The owner enters the definitive catalog through the panel: products, sizes, colors, prices, stock and photos.
- Until then, products from the owner's catalog are loaded as filler where they are complete, so the project can be shown to him.
- Bundles are deferred.
- Nothing is published until the project is finished. Progress is shown to the owner through screenshots or videos.

The third and fourth decisions **supersede** the "Seeding real data" section and slice 5 of `explore.md`.

### Working assumptions (reversible, not user decisions)

| Assumption | If it is wrong |
|---|---|
| Persist the current model first, then extend it | Fewer migrations, but database and model problems appear together |
| One subcategory level under the three top categories (for example Indumentaria > Mujer, Hombre) | The depth rule, navigation and listing filter change |
| Subcategory is optional, and listing a parent includes its subcategories' products | Listing rule and contract cases change |
| Brand is optional | Products without a brand need a value before publication |
| Images are optional, with the placeholder as fallback | Publishing needs an image check |
| `npm test` stays Docker-free; database tests use a separate command | Every contributor needs Docker for any test |
| The demo follows the rules in the next section | The affected rule changes; only slice 6 is touched |

## Local Demo Catalog

The user asked for the demo. **The rules below are working assumptions, not user decisions.**

| Topic | Rule |
|---|---|
| Loading | A separate, explicit command. Normal setup and automated tests use fictional data only |
| Privacy | The repository is public, so the demo data file and product photos are git-ignored and stay on this machine |
| Committed parts | The loader, its validated file format and a small fictional example |
| Content | Only what the source states. A product without printed sizes or colors loads with the options it has; nothing is invented as fact |
| Stock | An explicit demo placeholder, because the source has no stock |
| Descriptions | Rewritten without health or performance claims |
| Notice | A visible Spanish notice says that products, prices and availability are for demonstration |
| Repeatable | Running it again gives the same result, without duplicates |
| Removable | One command removes the demo data before the owner enters definitive data, and leaves other data alone |
| Reach | This machine only |

Design must decide how the site knows that demo data is loaded, so that the correct notice always appears.

## Owner-Managed Data

The model must let stage 4 add an editor without a code change for each new value.

| Rule | Consequence |
|---|---|
| Options, values, brands, subcategories, images, stock and publication status are data | No size, color, flavor or brand appears as a code constant or database enum. The set of publication states (draft, published, archived) is fixed; each product's status is data |
| The three top categories stay fixed in this change | They are rows, and navigation reads them from the repository |
| A draft may be incomplete | It can be saved without variants, brand, subcategory or images |
| Publication requires a valid product | Visitors never see a product without an active variant |
| Display order is stored | Categories, products, variants and images each have a position |
| Variants keep stable identifiers | They are deactivated rather than deleted, so later carts can refer to them |

Design must decide which fields a draft may leave empty and where publication completeness is enforced.

## Capabilities

### New Capabilities

- `catalog-persistence`: durable catalog storage, public read access limited to published data, no public writes, protection of exact stock and drafts, draft storage, image storage, fictional seed data, and behavior when the data source fails or is not configured.
- `demo-catalog`: loading, validating, repeating and removing local demo data, keeping it out of version control, and its content rules.

### Modified Capabilities

- `catalog-browsing`:
  - "Catalog Organization": three top categories, now with optional subcategories.
  - "Category Pages" and "Catalog Navigation": subcategory pages, and parent listings that include descendants.
  - "Product Listing" and "Product Detail": optional brand; ordered images with a placeholder fallback.
  - "Accessible Browsing": gallery operation and text alternatives.
  - "Sample Data Notice and Content": the fictional-only rule stays for all repository data. Local demo mode gets its own rule: real brands and product photos are allowed, health and performance claims stay forbidden, and the demonstration notice is mandatory.
  - "Sample Data Coverage": adds brand, subcategory and image cases, using fictional brands and neutral images.
- `project-tooling`: "Project Commands", "Reproducible Installation" and "Contributor README" gain the Docker prerequisite, local database commands, database test command and demo commands. "Repository Hygiene" adds demo data and photos to the ignored files.

**Unchanged:** `domain-isolation` requirements, the two-decimal price format, and the rule that building needs no database or secret.

## Approach

1. **Prove parity first.** Persist the current model and run the unchanged contract suite against both adapters. Extend the model only after both pass.
2. **Keep the domain independent.** Supabase code stays in `src/adapters/supabase`. Pages keep using the port and do not know the source.
3. **Read with low privilege.** The server uses the publishable key, so RLS applies. The secret key is used only by local seed, demo and test scripts, never by the application.
4. **Hide exact stock in the database.** Recommended: a generated `in_stock` column, column grants that omit `stock`, and RLS. The design phase makes the final choice.
5. **Hide drafts in the database.** Public reads return published products and their active variants only. The application filter is not the only barrier.
6. **Fail visibly.** Missing configuration or a database failure produces an error, never a 404 and never a silent fallback to sample data.
7. **Add brand and subcategories, then images.** Each step updates the domain, both adapters, a migration and the pages together.
8. **Load the demo last.** The loader needs the complete model. It validates the whole file before writing anything, and is tested with the fictional example only.

**TDD:** every behavior starts with an observed failing test. The database command fails loudly when the stack is down; it never skips. Access rules get negative tests through the API with the publishable key. Playwright stays at one worker.

### Slices and size

These are estimates of committed authored lines, excluding the lockfile and the local demo data. The tasks phase makes the binding forecast.

| Slice | Content | Lines |
|---|---|---|
| 1 | Supabase tooling, base schema, grants, RLS and access tests | 300-400 |
| 2 | Supabase adapter, contract parity, composition, error page, e2e seeding | 250-400 |
| 3 | Brand | 150-200 |
| 4 | Subcategories: listing rule, pages and navigation | 250-350 |
| 5 | Images: Storage, gallery, fallback, image configuration | 300-400 |
| 6 | Demo: loader, file format, fictional example, removal, notice and tests | 250-400 |

Total: about 1,500-2,150 lines, with docs and specs updated in each slice. The change exceeds the 400-line review limit as a whole, so **the user must approve the slicing before apply** (`ask-on-risk`). Slices are commits on `desarrollo`; there are no feature branches.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `supabase/` | New | Local configuration, migrations, fictional seed and neutral images |
| `src/adapters/supabase/` | New | Adapter for the existing port |
| `src/domain/catalog/` | Modified | Brand, subcategory and images; listing semantics |
| `src/adapters/in-memory/` | Modified | Same model; extended fictional data |
| `src/composition/catalog.ts` | Modified | Source selection without silent fallback |
| `src/app/` | Modified | Card, gallery, navigation, subcategory pages, `error.tsx` |
| `next.config.ts` | Modified | Images from local Storage |
| `tests/`, `vitest.config.mts`, `playwright.config.ts` | Modified | Contract, access and e2e tests; database command |
| Demo loader and fictional example (location set in design) | New | Validates, loads and removes demo data |
| `.gitignore` | Modified | Local Supabase state, demo data file and photos |
| `package.json`, lockfile | Modified | Supabase client and CLI; new scripts |
| `README.md`, `openspec/config.yaml` | Modified | Prerequisites, commands and current state |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Docker is not running, which blocks all database work | High | Check it before slice 1. Its daemon was off when last checked |
| Supabase CLI behaves unexpectedly on this Windows setup | Medium | Verify start, reset and stop before writing the schema |
| Exact stock or drafts leak through a wrong grant or policy | Medium | Revoke first, grant explicitly, and test denied reads |
| Product and variant policies refer to each other and recurse | Medium | Design resolves it; an access test covers the case |
| Photos of a draft can be opened by anyone who has the URL, if the bucket is public | Medium | Design chooses public or private access; if public, use unguessable names and document the limit |
| End-to-end tests now need Docker, and there is no CI | High | Document it; keep `npm test` Docker-free |
| The two adapters drift apart | Low | One contract suite runs against both |
| One subcategory level is too shallow for clothing | Medium | Store the hierarchy as data; confirm with the owner before slice 4 |
| The model does not suit the panel | Medium | Apply the owner-managed rules above; stage 4 proposal rechecks them |
| Client data or secrets reach the public repository | Medium | Add the ignore rules before creating the demo file; check tracked files before each commit; no keys, phone numbers or real catalog prices in any artifact |
| Demo prices or availability are taken for confirmed ones | Medium | Mandatory notice, placeholder stock, local use only |
| Database or e2e tests erase the demo, because they share one local database | High | Design isolates the data or documents reloading; reload and check the demo before showing it |
| Removing the demo deletes other data | Low | Removal targets demo records only, and a test covers it |
| The demo file has transcription errors | Medium | Format validation, plus a manual check against the source |

## Rollback Plan

Only a local database with fictional and demo data is affected. There is no production system or customer data to recover.

- **Demo data:** run the removal command, or rebuild the local database. The local demo file and photos remain until someone deletes them.
- **One slice:** revert its commits, in reverse order (6 to 1), then rebuild the local database from the remaining migrations. Remove the demo data before reverting slice 6, and keep its ignore rules while the local files exist.
- **Data source only:** reverting slice 2 returns the site to the in-memory source and makes the e2e tests Docker-free again. Slices 3 to 6 must be reverted first.
- **Whole change:** revert all slices, stop the local stack, and remove the local env values. Then run lint, typecheck, `npm test`, e2e and build.
- **Specs:** if the change was archived, also revert the merged deltas.

Rebuilding the local database deletes anything typed into it by hand. **This rollback stops being sufficient once real data exists.** Stage 7 must define backups and forward migrations.

## Dependencies

- Docker Desktop running at apply time.
- The user creates the `.env*` files by hand, including `.env.example`. Agents never read or write them. Design will list the variable names; `.env.example` holds no secret values.
- User approval of the slicing before apply.
- For slice 6, the owner's catalog as the source of the local demo file. The loader and its tests do not need it.

**Roadmap dependency:** the owner can use the panel only once a hosted environment exists. A local database is not reachable by him. The user decided to publish only once the project is finished, so the owner loads the definitive catalog at that point. The demo data must be removed before he starts, and the sample and demo notices retired once definitive products replace that data.

## Open Questions

None blocks specs or design.

| Question | For | Default until answered |
|---|---|---|
| Should prices hide ",00"? The real catalog uses whole pesos | Owner | Keep two decimals, as the current spec requires |
| Is one subcategory level enough, or does clothing also need a split such as tops and bottoms? | Owner | One level. Needed before slice 4 |

## Success Criteria

- [ ] The same contract suite passes against the in-memory and Supabase adapters.
- [ ] Listing, category and product pages are served from the local database, and a data change appears on the next request without a rebuild.
- [ ] With the publishable key, reading exact stock, drafts, archived products or inactive variants fails or returns nothing, and every write is rejected.
- [ ] A draft without variants or images can be stored and is not visible to visitors.
- [ ] A new brand, subcategory, option or value appears on the site by changing data only.
- [ ] A parent category lists its own products and those of its subcategories; a subcategory lists only its own.
- [ ] Products without a brand, subcategory or image display correctly, with the placeholder where needed.
- [ ] A database failure shows a Spanish error page with a 500 status; an unknown product still returns 404.
- [ ] `npm test` and the build pass with Docker stopped and no env values; the database test command fails clearly in that state.
- [ ] Lint, typecheck, `npm test`, database tests, e2e and build pass with the stack running.
- [ ] Repository data is fictional, the matching notice is visible on every catalog page, and no secret, client data or demo photo is tracked.
- [ ] The demo command loads a valid file, and running it twice gives the same catalog. An invalid file is rejected with a clear message and changes nothing.
- [ ] The removal command deletes all demo data and leaves other data unchanged.
- [ ] With the demo loaded, every catalog page shows the demonstration notice, and no description makes a health or performance claim.
- [ ] No automated test reads the local demo file or needs it to exist.
- [ ] RED was observed before GREEN for each new behavior.
- [ ] Each slice stays within 400 authored lines, or the excess is approved by the user first.
