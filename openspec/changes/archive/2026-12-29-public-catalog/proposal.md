# Proposal: Public Catalog

## Intent

Visitors can browse MoveFit's products by category and open a product to see its variants, price in ARS and availability.

Today the site is a placeholder with no business features. This is the first business capability. The cart, the WhatsApp order and the admin panel all depend on its product model.

## Recommendation: Two Changes

The exploration found six slices. This proposal recommends splitting them after slice 3 and is scoped accordingly.

| Change | Slices | Result | Needs Docker |
|---|---|---|---|
| `public-catalog` (this one) | 1. Domain, port, in-memory adapter<br>2. Listing and categories<br>3. Product detail | Browsable demo with fictional data | No |
| `catalog-persistence` (next) | 4. Local Supabase schema, RLS, seed<br>5. Supabase adapter and e2e wiring<br>6. Storage images | Same pages, served from the database | Yes |

**Why split**

- Slices 1-3 deliver visible behavior; slices 4-6 replace the data source behind it. Each can be verified and archived alone.
- The unverified parts (Supabase CLI on this Windows/Node setup, Docker, the env example file) all sit in slices 4-6. They should not hold back a finished UI.
- The security-sensitive work (grants, RLS, keys) gets its own specs and verification.
- One change of about 2,400 authored lines is hard to verify as a unit.

**Cost of splitting:** a second planning cycle, and a catalog that is a demo, not a launchable store, until the second change is done. The model could also drift from SQL. To limit that, the port and its contract tests are designed now for both adapters.

**Alternative:** keep one change with six slices. It has less planning overhead and proves the model against SQL before archive, but stays open until every Supabase unknown is resolved. If this is preferred, move the [follow-up section](#follow-up-change-catalog-persistence) into scope before writing specs.

## Scope

### In Scope

- Framework-free catalog model: categories, products, variants with up to two named options, and money as integer ARS centavos.
- Pure rules for price display range, availability and variant selection.
- `CatalogRepository` port, an in-memory adapter, and a contract test suite that a second adapter can reuse.
- Product listing and category pages with shareable URLs, reachable from the home page.
- Product detail with variant selection, price, availability and a not-found response.
- Fictional sample products, a neutral placeholder image, and a visible notice that products and prices are examples.

### Out of Scope

- Supabase schema, client, seed and Storage: deferred to `catalog-persistence`.
- Cart, WhatsApp order, admin panel, authentication and payments.
- Deployment, any remote Supabase project, and final branding.
- Search, filters, sorting controls, pagination and sale prices.

## Working Assumptions

The orchestrator set these. They were shown to the user, who asked to continue without objecting. **They are not confirmed user decisions.**

| Assumption | If it is wrong |
|---|---|
| Price is set per variant | The model is more general than needed |
| Out-of-stock products stay listed as "Sin stock" | Listing rule and tests change |
| Exact stock is not public; only availability is | Public data shape and later grants change |
| Three flat categories: Suplementos, Indumentaria, Accesorios | Navigation changes, and later the schema |
| No search or sale prices in v1 | Additive work on the port and pages |

## Capabilities

### New Capabilities

- `catalog-browsing`: listing, category pages, product detail, variant selection, ARS price display, availability, not-found behavior, and labeling of sample data.

### Modified Capabilities

Both deltas need the `project-foundation` specs to be archived into `openspec/specs/` first.

- `project-tooling`: "Spanish Placeholder Home Page" currently forbids catalog features; the home page becomes an entry point to the catalog. Update the scenarios in "Project Commands" and "Meaningful Initial Tests" that refer to placeholder content. Cart, ordering and final branding stay forbidden.
- `domain-isolation`: "Dedicated Business-Rule Directory" currently requires the directory to contain no business logic; it must allow catalog rules. The import restriction does not change.

## Approach

1. **Domain first.** `src/domain/catalog` holds types, rules and the port. It follows the existing import rule: only `./` and `@/domain/`, never `..`.
2. **One model for all product types.** A product has variants on zero, one or two named axes: flavor and weight for supplements, size and color for clothing, a single default variant for accessories. JSON attributes were rejected for weak constraints, and fully normalized options for unneeded complexity.
3. **Port and adapters.** The in-memory adapter lives outside the domain. One server-only composition module chooses the adapter, so pages do not know the data source.
4. **Exact stock stays on the server.** The port returns availability, not quantities, so counts never reach the browser.
5. **Dynamic rendering from the start.** Catalog routes render per request. Otherwise the later database reads could run once at build time and freeze prices. The build keeps needing no database or secret.
6. **Host neutrality.** No host-specific package, configuration or API.
7. **Copy and data.** Site copy is in neutral, professional Spanish. Samples are clearly fictional, with no real third-party brands and no health or performance claims.

**TDD:** each behavior starts with an observed failing test. `npm test` covers the domain, adapter and contract; Playwright covers the pages.

**Delivery:** auto-chain, stacked-to-main, three slices of about 400 authored lines each. Slice 1 is not visible to visitors; slices 2 and 3 are. The tasks phase makes the binding forecast. Push, PRs and deployment are not authorized.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/domain/catalog/` | New | Model, rules and port |
| `src/domain/README.md` | Modified | Mention the catalog rules |
| `src/adapters/in-memory/` | New | Adapter and fictional sample data |
| `src/composition/catalog.ts` | New | Server-only adapter selection |
| `src/app/` | New/Modified | Catalog routes and components; home page entry |
| `tests/` | New | Domain, contract and catalog e2e tests |
| `tests/e2e/home.spec.ts` | Modified | Replaces the "no links" and placeholder assertions |
| `README.md`, `openspec/config.yaml` | Modified | Current project state |

No new runtime dependency or environment variable is expected.

## Follow-up Change: `catalog-persistence`

Recorded so that this change stays compatible. It needs its own proposal.

- **Schema:** the same model in Postgres, with stable variant ids that are deactivated rather than deleted, so later carts and orders can refer to them.
- **Access:** RLS on every table, explicit read-only grants, no write access, exact stock not selectable. The app uses the publishable key only, on the server.
- **Tests:** the Supabase adapter passes the same contract suite. Integration tests run separately so `npm test` stays Docker-free. `npm run test:e2e` will need Docker and the local stack from slice 5.
- **Env example:** a user permission rule blocks agents from editing `.env.*`, which includes `.env.example`. The user must create that file at slice 5. Agents must not work around the rule.
- **Images:** Storage and image configuration come last.
- **Remote:** only a local stack is planned. A remote project is not authorized.

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Foundation specs and the home e2e test forbid this work | High | Archive `project-foundation` first, write the two MODIFIED deltas, and change the home test through RED/GREEN |
| Sample data is taken for real MoveFit products or prices | Medium | Fictional names, visible notice on catalog pages, and no publication as a real store |
| Real product data does not fit the model | Medium | Ask the owner for a few real examples before the schema is written |
| The in-memory model drifts from SQL | Medium | Reusable contract suite; design reviews the port against the planned schema |
| Prices are frozen at build time | Medium | Explicit dynamic rendering, checked in the build's route output; a data-change e2e follows with the database |
| A slice exceeds 400 authored lines | Medium | Forecast in tasks; split by behavior and never drop tests to fit |
| Supabase CLI on this Windows/Node setup is unverified (follow-up) | Medium | Verify it first in slice 4, before writing the schema |
| E2E starts to need Docker (follow-up) | High | Document the prerequisite and keep `npm test` Docker-free |

## Rollback Plan

There is no database, deployment or user data in this change, so rollback only affects the repository.

- **One slice:** revert its commits. Revert in reverse order (3, 2, 1), because later slices depend on earlier ones.
- **Slice 2:** reverting it restores the placeholder home page and its original e2e test together.
- **Whole change:** revert all three slices, then run lint, typecheck, unit tests, e2e and build to confirm the foundation state.
- **Specs:** if the change was already archived, also revert the merged deltas so that the specs match the code.

## Dependencies

- `project-foundation` verified and archived.
- No Docker, Supabase account or secret for this change.

## Open Questions

None blocks specs or design.

- **Split (settled):** the orchestrator accepted two changes on 2026-12-29 and told the user. It is a technical decision, not a user request.
- **Real product data:** which products, variants and prices exist? Needed before the schema is final and before launch.
- **Brand assets:** logo, colors and Instagram account. Neutral styling is used until then.

## Success Criteria

- [ ] From the home page, a visitor can reach the listing, each of the three categories and a product detail.
- [ ] A category page shows only that category's published products, and its URL can be opened directly.
- [ ] The detail page updates price and availability when a different variant is selected.
- [ ] Prices display in ARS using Argentine formatting and are stored as integer centavos.
- [ ] Out-of-stock products stay listed as "Sin stock", and no exact quantity reaches the browser.
- [ ] An unknown category or product shows a Spanish not-found page.
- [ ] Every catalog page shows the sample-data notice; samples contain no real third-party brand or health claim.
- [ ] The in-memory adapter passes a contract suite that does not depend on that adapter.
- [ ] The build output reports the catalog routes as dynamic, and the build needs no database or secret.
- [ ] Lint, typecheck, `npm test`, `npm run test:e2e` and build all exit successfully, without Docker.
- [ ] RED was observed before GREEN for each new behavior.
- [ ] Each slice stays within about 400 authored changed lines, or the excess is reported with a reason.
